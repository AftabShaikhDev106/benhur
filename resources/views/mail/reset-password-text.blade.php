{{ $brand }}

Choose a new password

@if($firstName)Bonjour {{ $firstName }}, we @else We @endif received a request to reset the password of your account. The link below is valid for {{ $expires }} minutes and can be used once.

{{ $url }}

If you did not ask for this, you can ignore this email — your password stays unchanged.
@if($concierge)

Questions? Write to the concierge at {{ $concierge }}.
@endif
