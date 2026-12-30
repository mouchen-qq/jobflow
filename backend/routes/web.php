<?php

use App\Directory;
use App\Models\Application;
use App\Models\Category;
use App\Models\Company;
use App\Models\Cv;
use App\Models\Setting;
use App\Services;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

Route::prefix('api')->group(function () {
    Route::get('session', fn () => ['csrf' => csrf_token(), 'logged' => Auth::check()]);
    Route::post('login', function (Request $r) {
        $r->validate(['password' => 'required|string']);
        abort_unless(Auth::attempt(['email' => 'local@localhost', 'password' => $r->password]), 403, 'Mot de passe incorrect');
        $r->session()->regenerate();

        return ['csrf' => csrf_token()];
    })->middleware('throttle:6,1');
    Route::middleware('auth')->group(function () {
        Route::post('logout', function (Request $r) {
            Auth::logout();
            $r->session()->invalidate();

            return [];
        });
        Route::get('state', function () {
            $settings = Setting::firstOrCreate(['id' => 1], ['data' => []])->data;

            return ['companies' => Company::with('categories')->orderBy('name')->get()->map(fn ($c) => ['id' => $c->id, 'name' => $c->name, 'disabled' => (bool) $c->disabled, 'categories' => $c->categories->pluck('name')] + $c->data),
                'categories' => Category::orderBy('name')->pluck('name'),
                'applications' => Application::latest('id')->get(), 'cvs' => Cv::orderByDesc('favorite')->get(),
                'settings' => array_intersect_key($settings, array_flip(['signature', 'profile', 'preferences', 'client_id', 'redirect_uri'])) + ['connected' => isset($settings['refresh_token']), 'secret' => isset($settings['client_secret']), 'ai' => isset($settings['key'])]];
        });
        Route::post('settings', function (Request $r) {
            $s = Setting::findOrFail(1);
            $data = $r->validate(['signature' => 'nullable|string|max:500', 'profile' => 'nullable|string|max:5000', 'preferences' => 'nullable|string|max:2000', 'client_id' => 'nullable|string|max:500', 'client_secret' => 'nullable|string|max:500', 'key' => 'nullable|string|max:500', 'redirect_uri' => ['nullable', 'regex:~^http://(localhost|127\.0\.0\.1):[0-9]{1,5}/api/callback$~']]);
            $old = $s->data;
            if (! empty($data['client_secret']) || ($data['client_id'] ?? null) != ($old['client_id'] ?? null)) {
                unset($old['refresh_token']);
            }
            if ($r->boolean('clear')) {
                unset($old['key']);
            }
            $s->update(['data' => array_filter($data, fn ($v, $k) => $v || ! in_array($k, ['client_secret', 'key']), ARRAY_FILTER_USE_BOTH) + $old]);

            return [];
        });
        Route::post('companies', function (Request $r) {
            $v = $r->validate(['rows' => 'required|array|max:500', 'approved' => 'sometimes|array', 'approved.*' => 'string', 'id' => 'nullable|integer|exists:companies,id']);
            abort_if(isset($v['id']) && count($v['rows']) !== 1, 422);

            return DB::transaction(fn () => Directory::rows($v['rows'], $v['approved'] ?? null, $v['id'] ?? null));
        });
        Route::post('companies/availability', function (Request $r) {
            $v = $r->validate([
                'ids' => 'required|array|min:1|max:500',
                'ids.*' => 'integer|distinct|exists:companies,id',
                'disabled' => 'required|boolean',
            ]);

            return DB::transaction(function () use ($v) {
                $query = Company::whereIn('id', $v['ids'])->where('disabled', ! $v['disabled']);
                $changed = $query->update(['disabled' => $v['disabled']]);
                abort_unless($changed === count($v['ids']), 409, 'Liste modifiée. Actualisez la page.');

                return ['changed' => $changed];
            });
        });
        Route::post('cv', function (Request $r) {
            $r->validate(['file' => 'required|file|max:5120|extensions:pdf,docx|mimes:pdf,docx,zip']);
            $f = $r->file('file');
            $ext = strtolower($f->getClientOriginalExtension());
            if ($ext === 'docx') {
                $zip = new ZipArchive;
                abort_unless($zip->open($f->path()) === true && $zip->locateName('word/document.xml') !== false && $zip->locateName('[Content_Types].xml') !== false && $zip->locateName('word/vbaProject.bin') === false, 422, 'DOCX invalide');
                $zip->close();
            } else {
                abort_unless($f->getMimeType() === 'application/pdf' && file_get_contents($f->path(), false, null, 0, 5) === '%PDF-', 422, 'PDF invalide');
            }
            $path = $f->storeAs('cv', Str::uuid().'.'.$ext, 'local');
            abort_unless($path, 500);

            return Cv::create(['name' => Str::limit($f->getClientOriginalName(), 210), 'path' => $path, 'favorite' => Cv::count() === 0]);
        });
        Route::get('cv/{cv}', fn (Cv $cv) => Storage::disk('local')->download($cv->path, 'CV.'.pathinfo($cv->path, PATHINFO_EXTENSION), ['X-Content-Type-Options' => 'nosniff']));
        Route::post('cv/{cv}', function (Cv $cv) {
            DB::transaction(function () use ($cv) {
                Cv::query()->update(['favorite' => false]);
                $cv->update(['favorite' => true]);
            });

            return [];
        });
        Route::delete('cv/{cv}', function (Cv $cv) {
            Storage::disk('local')->delete($cv->path);
            $cv->delete();
            if ($cv->favorite) {
                Cv::first()?->update(['favorite' => true]);
            }

return [];
        });
        Route::post('applications', function (Request $r) {
            $data = $r->validate(['company_id' => 'required|integer|exists:companies,id', 'cv_id' => 'nullable|integer|exists:cvs,id', 'subject' => ['required', 'string', 'max:500', 'not_regex:/[\r\n]/'], 'body' => 'required|string|max:12000', 'days' => 'required|integer|min:1|max:365']);

            return DB::transaction(function () use ($r, $data) {
                Setting::lockForUpdate()->findOrFail(1);
                $c = Company::lockForUpdate()->findOrFail($data['company_id']);
                abort_if($c->disabled, 422, 'Entreprise désactivée');
                $recipient = strtolower($c->data['email'] ?? '') ?: null;
                $last = Application::where('company_id', $c->id)->when($recipient, fn ($q) => $q->orWhere('recipient', $recipient))->max('id');
                abort_if($last && $r->integer('reviewed') != $last, 409, 'Candidature existante. Vérifiez l’historique.');

                return Application::create($data + ['company' => $c->name, 'recipient' => $recipient, 'cv' => Cv::find($data['cv_id'] ?? null)?->name])->refresh();
            });
        });
        Route::post('status/{application}', function (Request $r, Application $application) {
            $v = $r->validate(['status' => 'required|in:Réponse,Entretien,Refusé,Accepté,Écarté,Erreur']);
            $application->update($v);

            return [];
        });
        Route::get('connect', [Services::class, 'connect']);
        Route::get('callback', [Services::class, 'callback']);
        Route::post('disconnect', [Services::class, 'disconnect']);
        Route::post('draft/{application}', [Services::class, 'draft']);
        Route::post('sync/{application}',[Services::class, 'sync']);
        Route::post('generate',[Services::class, 'generate'])->middleware('throttle:10,1');
    });
});
