<?php

/*
 * Reverse proxies / load balancers whose X-Forwarded-* headers are trusted
 * (audit H1). Read by Laravel's global TrustProxies middleware.
 *
 * Default: none. Set TRUSTED_PROXIES on the host once it is chosen, e.g.
 *   TRUSTED_PROXIES=10.0.0.0/8,172.16.0.0/12   (the load balancer's private range)
 *   TRUSTED_PROXIES=*                          (only when the app is reachable
 *                                               exclusively through the proxy)
 * Trusting a proxy the client can bypass lets anyone spoof their IP (which
 * the login/registration throttles key on) and the request scheme.
 */
return [
    'proxies' => env('TRUSTED_PROXIES') ?: null,
];
