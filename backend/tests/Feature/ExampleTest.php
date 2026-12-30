<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Company;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_callback_returns_to_the_frontend_origin(): void
    {
        Http::preventStrayRequests();
        Http::fake([\App\Services::TOKEN => Http::response([
            'access_token' => 'fake-access', 'refresh_token' => 'fake-refresh',
        ])]);
        $this->actingAs(User::factory()->create())->getJson('/api/state')->assertOk();
        Setting::first()->update(['data' => [
            'client_id' => 'fake', 'client_secret' => 'fake',
            'redirect_uri' => 'http://127.0.0.1:3000/api/callback',
        ]]);
        $this->withSession(['oauth' => 'test-state'])
            ->get('http://127.0.0.1:8000/api/callback?state=test-state&code=fake')
            ->assertStatus(302)->assertHeader('Location', '/');
        $this->getJson('/api/state')->assertJsonPath('settings.connected', true);
    }

    public function test_pipeline(): void
    {
        Http::preventStrayRequests();
        Storage::fake('local');
        $this->getJson('/api/state')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/api/state')->assertOk();
        $row = ['name' => 'Studio', 'email' => 'info@example.org', 'website' => 'https://www.example.org', 'categories' => ['Tech', 'TECH']];
        $this->postJson('/api/companies', ['rows' => [$row]])->assertJsonPath('count', 1);
        $this->assertDatabaseCount('companies', 0);
        $this->postJson('/api/companies', ['rows' => [$row], 'approved' => []])->assertUnprocessable();
        $this->postJson('/api/companies', ['rows' => [$row], 'approved' => ['Tech']])->assertOk();
        $this->assertDatabaseCount('company_category', 1);
        $this->postJson('/api/companies', ['rows' => [['name' => 'Studio!'], ['name' => 'Different', 'website' => 'http://example.org']]])->assertJsonPath('count', 0);
        $this->post('/api/cv', ['file' => UploadedFile::fake()->createWithContent('sample.pdf', "%PDF-1.4\n%%EOF")], ['Accept' => 'application/json'])->assertCreated();
        $params = ['company_id' => Company::first()->id, 'cv_id' => 1, 'subject' => 'Test', 'body' => 'Essai', 'days' => 7];
        $this->postJson('/api/applications', $params)->assertSuccessful()->assertJsonPath('cv', 'sample.pdf');
        $this->postJson('/api/applications', $params)->assertConflict();
        $this->postJson('/api/status/1', ['status' => 'En attente'])->assertUnprocessable();
        Setting::first()->update(['data' => ['client_id' => 'test', 'client_secret' => 'example-secret', 'key' => 'example-key', 'refresh_token' => 'example-token']]);
        $this->getJson('/api/state')->assertDontSee('example-secret')->assertDontSee('example-key')->assertDontSee('example-token');
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['access_token' => 'mock']),
            'gmail.googleapis.com/*/profile' => Http::response(['emailAddress' => 'demo@example.org']),
            'gmail.googleapis.com/*/drafts' => Http::response(['id' => 'd', 'message' => ['threadId' => 't']]),
            'gmail.googleapis.com/*/drafts/d*' => Http::sequence()->push([])->push([], 404),
            'gmail.googleapis.com/*/threads/t*' => Http::response(['messages' => [['labelIds' => ['SENT'], 'internalDate' => '1700000000000', 'payload' => ['headers' => [['name' => 'To', 'value' => 'info@example.org']]]]]]),
            'api.openai.com/*' => Http::response(['choices' => [['message' => ['content' => 'Version courte']]]]),
        ]);
        $this->postJson('/api/generate', ['id' => 1])->assertJsonPath('body', 'Version courte');
        $this->postJson('/api/draft/1')->assertOk()->assertJsonPath('status', 'À envoyer');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/drafts') && str_contains(base64_decode(strtr($r['message']['raw'], '-_', '+/')), 'CV.pdf'));
        $this->postJson('/api/draft/1')->assertConflict();
        $this->postJson('/api/sync/1')->assertUnprocessable();
        $this->assertNull(Application::first()->sent_at);
        $this->postJson('/api/sync/1')->assertOk()->assertJsonPath('status', 'En attente');
        $this->deleteJson('/api/cv/1')->assertOk();
        $this->assertSame('sample.pdf',Application::first()->cv);
    }
}
