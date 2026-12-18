<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="csrf-token" content="{{ csrf_token() }}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    @php($seo ??= app(\App\Services\Seo::class)->for(request()))
    {{-- `inertia` attributes let Inertia's head manager replace these on client visits (SeoHead). --}}
    <title inertia>{{ $seo['fullTitle'] }}</title>
    <meta name="description" content="{{ $seo['description'] }}" inertia="description" />
    <meta name="robots" content="{{ $seo['robots'] }}" inertia="robots" />
    <link rel="canonical" href="{{ $seo['canonical'] }}" inertia="canonical" />
    <meta property="og:site_name" content="Maison Benhur" />
    <meta property="og:title" content="{{ $seo['fullTitle'] }}" inertia="og:title" />
    <meta property="og:description" content="{{ $seo['description'] }}" inertia="og:description" />
    <meta property="og:type" content="{{ $seo['type'] }}" inertia="og:type" />
    <meta property="og:url" content="{{ $seo['canonical'] }}" inertia="og:url" />
    @if($seo['image'])<meta property="og:image" content="{{ $seo['image'] }}" inertia="og:image" />
    @endif
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500&family=Inter:wght@300;400;500;600&display=swap"
      rel="stylesheet"
    />
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
  </head>
  <body class="bg-ivory-100 text-ink-900 font-sans antialiased selection:bg-gold-300/40 selection:text-ink-950">
    @inertia
  </body>
</html>
