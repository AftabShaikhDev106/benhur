<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Serialises an order into the frontend `Order` TypeScript shape.
 *
 * @mixin Order
 */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'orderNumber' => $this->order_number,
            'customerId' => (string) $this->user_id,
            'customerName' => $this->customer_name,
            'customerEmail' => $this->customer_email,
            'items' => $this->items->map(fn ($item) => [
                'productId' => (string) $item->product_id,
                'variantId' => $item->product_variant_id ? (string) $item->product_variant_id : null,
                'productName' => $item->product_name,
                'variantVolume' => $item->variant_volume,
                'sku' => $item->sku,
                'unitPrice' => (float) $item->unit_price,
                'quantity' => $item->quantity,
                'image' => $item->image,
            ])->values()->all(),
            'subtotal' => (float) $this->subtotal,
            'shippingFee' => (float) $this->shipping_fee,
            'tax' => (float) $this->tax,
            'total' => (float) $this->total,
            'status' => $this->status,
            'paymentStatus' => $this->payment_status,
            'shippingAddress' => $this->shipping_address,
            'giftNote' => $this->gift_note,
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
