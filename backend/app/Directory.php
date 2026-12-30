<?php

namespace App;

use App\Models\Category;
use App\Models\Company;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class Directory
{
    public static function key($s)
    {
        return Str::slug($s, '');
    }

    public static function rows($rows, $approved = null, $id = null)
    {
        $names = Company::when($id, fn ($q) => $q->where('id', '!=', $id))->pluck('name', 'normalized')->all();
        $domains = Company::when($id, fn ($q) => $q->where('id', '!=', $id))->whereNotNull('domain')->pluck('name', 'domain')->all();
        $emails = [];
        foreach (Company::when($id, fn ($q) => $q->where('id', '!=', $id))->get(['name', 'data']) as $company) {
            $emails[strtolower(trim($company->data['email'] ?? ''))] = $company->name;
        }
        $tags = Category::pluck('id', 'normalized')->all();
        $preview = [];
        $new = [];
        $count = 0;
        foreach ($rows as $index => $row) {
            abort_unless(is_array($row), 422);
            $rules = array_fill_keys(explode(' ', 'activity roles exclusions notes body staff location email_type subject'), 'nullable|string|max:6000');
            foreach (['website', 'contact', 'maps', 'search', 'sources.*'] as $url) {
                $rules[$url] = 'nullable|url:http,https|max:2048';
            }
            $v = Validator::make($row, $rules + ['name' => 'required|string|max:200', 'email' => 'nullable|email:rfc|max:254', 'categories' => 'nullable|array|max:30', 'categories.*' => 'required|string|max:100', 'sources' => 'nullable|array|max:20', 'priority' => 'nullable|in:A,B,C']);
            $name = $row['name'] ?? '';
            $error = $v->errors()->first();
            $key = $error ? '' : self::key($name);
            $domain = $error ? null : (preg_replace('/^www\./', '', strtolower(parse_url($row['website'] ?? '', PHP_URL_HOST) ?? '')) ?: null);
            $dup = $names[$key] ?? $domains[$domain] ?? null;
            $error = $error ?: (! $key ? 'Nom invalide' : ($dup ? "Doublon : $dup" : ''));
            $warning = null;
            $email = $error ? '' : strtolower(trim($row['email'] ?? ''));
            if ($email !== '' && isset($emails[$email])) {
                $conflict = 'E-mail déjà utilisé par '.$emails[$email];
                if ($id || count($rows) === 1) {
                    $error = $conflict;
                } else {
                    $warning = $conflict.' — import sans adresse, à vérifier';
                    $email = '';
                }
            }
            $preview[] = ['name' => is_string($name) ? $name : '?', 'error' => $error, 'warning' => $warning, 'missing' => array_values(array_filter(['email', 'contact', 'sources'], fn ($k) => empty($row[$k])))];
            if ($error) {
                abort_if($id, 422, $error);

                continue;
            }
            if ($email !== '') {
                $emails[$email] = $name;
            }
            $names[$key] = $name;
            if ($domain) {
                $domains[$domain] = $name;
            }
            $data = $v->validated();
            if ($warning) {
                unset($data['email'], $data['email_type']);
                $data['notes'] = trim(($data['notes'] ?? '')."\n".$warning);
            }
            $ids = [];
            foreach ($data['categories'] ?? [] as $tag) {
                $k = self::key($tag);
                abort_if(! $k, 422, 'Catégorie invalide');
                if (! isset($tags[$k])) {
                    $new[$k] ??= $tag;
                    if ($approved === null) {
                        continue;
                    }
                    abort_unless(in_array($tag, $approved, true), 422, "Validez la catégorie $tag");
                    $tags[$k] = Category::create(['name' => $tag, 'normalized' => $k])->id;
                }$ids[] = $tags[$k];
            }
            if ($approved !== null) {
                unset($data['categories'],$data['name']);
                $c = $id ? Company::findOrFail($id) : new Company;
                $c->fill(compact('data', 'name', 'domain') + ['normalized' => $key])->save();
                $c->categories()->sync(array_unique($ids));
            }$count++;
        }

        return compact('count','preview') + ['new' => array_values($new)];
    }
}
