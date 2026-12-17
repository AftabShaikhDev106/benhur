<?php

namespace App\Http\Resources;

use App\Models\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Serialises a collection into the frontend `Collection` TypeScript shape. @mixin Collection */
class CollectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'subtitle' => $this->subtitle,
            'description' => $this->description,
            'editorialStory' => $this->editorial_story,
            'heroImage' => $this->hero_image,
            'accentTone' => $this->accent_tone,
            'featured' => $this->featured,
            'sortOrder' => $this->sort_order,
            'status' => $this->status,
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
