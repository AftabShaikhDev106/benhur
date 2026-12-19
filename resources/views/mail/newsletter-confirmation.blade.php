@php
    $serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
    $sans = "Inter, 'Helvetica Neue', Arial, sans-serif";
@endphp
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Confirm your subscription</title>
</head>
<body style="margin:0;padding:0;background:#f4efe6;color:#1c1a17;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe6;">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fbf8f2;border:1px solid #e4d9c6;">
  <tr><td align="center" style="padding:36px 32px 20px;border-bottom:1px solid #e4d9c6;">
    <div style="font-family:{{ $serif }};font-size:28px;letter-spacing:6px;text-transform:uppercase;color:#1c1a17;">{{ $brand }}</div>
    @if($tagline)<div style="font-family:{{ $sans }};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#a07d3b;margin-top:6px;">{{ $tagline }}</div>@endif
  </td></tr>

  <tr><td style="padding:32px 32px 8px;">
    <div style="font-family:{{ $sans }};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#a07d3b;">Le Salon Privé</div>
    <h1 style="font-family:{{ $serif }};font-weight:400;font-size:32px;margin:8px 0 12px;color:#1c1a17;">Confirm your subscription</h1>
    <p style="font-family:{{ $sans }};font-size:14px;line-height:1.6;color:#4a443c;margin:0;">
      Someone — we hope you — asked to receive Letters from Grasse at this address. Your subscription starts only when you confirm. The link is valid for {{ $hours }} hours and can be used once.
    </p>
  </td></tr>

  <tr><td align="center" style="padding:24px 32px 12px;">
    <a href="{{ $url }}" style="display:inline-block;background:#1c1a17;color:#fbf8f2;font-family:{{ $sans }};font-size:11px;letter-spacing:3px;text-transform:uppercase;text-decoration:none;padding:14px 28px;">Confirm Subscription</a>
  </td></tr>

  <tr><td style="padding:12px 32px 36px;">
    <p style="font-family:{{ $sans }};font-size:12px;line-height:1.6;color:#7a7266;margin:0;">
      If you did not ask for this, ignore this email — you will not be subscribed. To stop any further confirmation emails to this address, <a href="{{ $unsubscribeUrl }}" style="color:#a07d3b;">decline here</a>.
    </p>
    <p style="font-family:{{ $sans }};font-size:11px;line-height:1.6;color:#7a7266;margin:14px 0 0;word-break:break-all;">
      If the button does not work, paste this address into your browser:<br>
      <a href="{{ $url }}" style="color:#a07d3b;">{{ $url }}</a>
    </p>
    @if($concierge)
    <p style="font-family:{{ $sans }};font-size:12px;color:#7a7266;margin:20px 0 0;">Questions? Write to the concierge at <a href="mailto:{{ $concierge }}" style="color:#a07d3b;">{{ $concierge }}</a>.</p>
    @endif
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>
