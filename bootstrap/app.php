<?php

use App\Http\Middleware\EnsureUserIsAdmin;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\ShareSeo;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            ShareSeo::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
        // Global (not in the web group): the admin guard is sorted ahead of the
        // web group (see below), and errors/redirects must carry the headers too.
        $middleware->append(SecurityHeaders::class);
        $middleware->alias(['admin' => EnsureUserIsAdmin::class]);
        // Browsers post CSP reports without a CSRF token (TD-057).
        $middleware->validateCsrfTokens(except: ['csp-report']);
        // Authorise before route-model binding: otherwise a guest gets 404 for a
        // non-existent /admin/orders/{number} but a login redirect for a real one,
        // revealing which order numbers exist.
        $middleware->prependToPriorityList(
            before: SubstituteBindings::class,
            prepend: EnsureUserIsAdmin::class,
        );
        $middleware->redirectGuestsTo(fn () => route('login'));
        $middleware->redirectUsersTo(fn (Request $request) => $request->user()?->isAdmin()
            ? route('admin.dashboard')
            : route('account.overview'));
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        // Inertia form posts that are throttled, expired (CSRF) or refused would
        // otherwise open Inertia's raw-HTML error modal (audit F4). Send the
        // visitor back to the form with a readable message in the `request`
        // error key instead, which the page's onError handler shows.
        $exceptions->respond(function (SymfonyResponse $response, Throwable $e, Request $request) {
            $status = $response->getStatusCode();
            if (! $request->header('X-Inertia') || $request->isMethod('GET') || ! in_array($status, [403, 419, 429], true)) {
                return $response;
            }
            $retryAfter = (int) $response->headers->get('Retry-After', 0);
            $message = match ($status) {
                429 => 'Too many attempts. Please try again in '.max(1, $retryAfter).' '.($retryAfter === 1 ? 'second' : 'seconds').'.',
                419 => 'Your session expired. Please try again.',
                403 => 'This action is not permitted.',
            };

            // 303 so the browser follows with GET even for PUT/PATCH/DELETE: these
            // limits run before HandleInertiaRequests, which would otherwise convert it.
            return back(303)->withErrors(['request' => $message]);
        });
    })->create();
