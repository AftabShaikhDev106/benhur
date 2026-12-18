@php
    $fmt = new NumberFormatter('en_IN', NumberFormatter::CURRENCY);
    $fmt->setAttribute(NumberFormatter::MAX_FRACTION_DIGITS, 2);
    $money = fn ($v) => $fmt->formatCurrency((float) $v, 'INR');
    $a = $order->shipping_address ?? [];
    $serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
    $sans = "Inter, 'Helvetica Neue', Arial, sans-serif";
@endphp
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Order {{ $order->order_number }}</title>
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
    <div style="font-family:{{ $sans }};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#a07d3b;">Order Reserved</div>
    <h1 style="font-family:{{ $serif }};font-weight:400;font-size:32px;margin:8px 0 12px;color:#1c1a17;">Merci, {{ \Illuminate\Support\Str::before($order->customer_name, ' ') ?: $order->customer_name }}</h1>
    <p style="font-family:{{ $sans }};font-size:14px;line-height:1.6;color:#4a443c;margin:0;">
      Your order <strong style="color:#1c1a17;">{{ $order->order_number }}</strong> has been recorded and your selection is reserved.
    </p>
    @if($order->payment_status !== 'paid')
    <p style="font-family:{{ $sans }};font-size:13px;line-height:1.6;color:#4a443c;margin:16px 0 0;padding:12px 14px;border:1px solid #d9c28f;background:#fffdf8;">
      <strong>Payment pending.</strong> Online payment is not yet available and no payment has been taken for this order.
    </p>
    @endif
  </td></tr>

  <tr><td style="padding:24px 32px 8px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e4d9c6;">
      @foreach($order->items as $item)
      <tr>
        <td style="padding:14px 0;border-bottom:1px solid #e4d9c6;font-family:{{ $sans }};font-size:13px;color:#4a443c;">
          <div style="font-family:{{ $serif }};font-size:19px;color:#1c1a17;">{{ $item->product_name }}</div>
          {{ $item->variant_volume }} · SKU {{ $item->sku }}<br>
          {{ $money($item->unit_price) }} × {{ $item->quantity }}
        </td>
        <td align="right" valign="top" style="padding:14px 0;border-bottom:1px solid #e4d9c6;font-family:{{ $sans }};font-size:14px;color:#1c1a17;white-space:nowrap;">{{ $money($item->line_total) }}</td>
      </tr>
      @endforeach
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:{{ $sans }};font-size:13px;color:#4a443c;margin-top:12px;">
      <tr><td style="padding:3px 0;">Subtotal</td><td align="right">{{ $money($order->subtotal) }}</td></tr>
      <tr><td style="padding:3px 0;">Courier shipping</td><td align="right">{{ (float) $order->shipping_fee === 0.0 ? 'Complimentary' : $money($order->shipping_fee) }}</td></tr>
      @if((float) $order->discount_total > 0)<tr><td style="padding:3px 0;">Discount</td><td align="right">−{{ $money($order->discount_total) }}</td></tr>@endif
      @if((float) $order->tax > 0)<tr><td style="padding:3px 0;">Tax</td><td align="right">{{ $money($order->tax) }}</td></tr>@endif
      <tr><td style="padding:10px 0 0;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#1c1a17;">Total</td>
          <td align="right" style="padding:10px 0 0;font-family:{{ $serif }};font-size:26px;color:#1c1a17;">{{ $money($order->total) }}</td></tr>
    </table>
  </td></tr>

  <tr><td style="padding:24px 32px;">
    <div style="font-family:{{ $sans }};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#a07d3b;">Courier Destination</div>
    <p style="font-family:{{ $sans }};font-size:13px;line-height:1.6;color:#4a443c;margin:8px 0 0;">
      <span style="font-family:{{ $serif }};font-size:18px;color:#1c1a17;">{{ $a['fullName'] ?? '' }}</span><br>
      {{ $a['line1'] ?? '' }}@if(!empty($a['line2']))<br>{{ $a['line2'] }}@endif<br>
      {{ $a['city'] ?? '' }}, {{ $a['state'] ?? '' }} {{ $a['postalCode'] ?? '' }}<br>
      {{ $a['country'] ?? '' }}<br>{{ $a['phone'] ?? '' }}
    </p>
    @if($order->gift_note)
    <p style="font-family:{{ $serif }};font-style:italic;font-size:17px;color:#4a443c;margin:16px 0 0;padding-top:12px;border-top:1px solid #e4d9c6;">“{{ $order->gift_note }}”</p>
    @endif
  </td></tr>

  <tr><td align="center" style="padding:8px 32px 36px;">
    <a href="{{ $orderUrl }}" style="display:inline-block;background:#1c1a17;color:#fbf8f2;font-family:{{ $sans }};font-size:11px;letter-spacing:3px;text-transform:uppercase;text-decoration:none;padding:14px 28px;">View Your Order</a>
    @if($concierge)
    <p style="font-family:{{ $sans }};font-size:12px;color:#7a7266;margin:20px 0 0;">Questions? Write to the concierge at <a href="mailto:{{ $concierge }}" style="color:#a07d3b;">{{ $concierge }}</a>.</p>
    @endif
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>
