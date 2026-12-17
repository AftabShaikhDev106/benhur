<?php

namespace App\Http\Requests\Admin;

use App\Models\Collection;
use App\Support\Fragrance;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CollectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'slug' => Str::lower(trim((string) $this->input('slug'))),
            'assignedProductIds' => array_values(array_unique(array_map('strval', (array) $this->input('assignedProductIds', [])))),
        ]);
    }

    public function rules(): array
    {
        $collectionId = $this->route('collection')?->id;
        $publishing = $this->input('status') === Collection::STATUS_PUBLISHED;

        return [
            'name' => ['required', 'string', 'min:2', 'max:255'],
            'slug' => ['required', 'string', 'min:2', 'max:255', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('collections', 'slug')->ignore($collectionId)],
            // Publishing requirements mirror the collection editor.
            'subtitle' => array_merge(['nullable', 'string', 'max:255'], $publishing ? ['required'] : []),
            'description' => array_merge(['nullable', 'string', 'max:5000'], $publishing ? ['required', 'min:15'] : []),
            'editorialStory' => array_merge(['nullable', 'string', 'max:10000'], $publishing ? ['required', 'min:20'] : []),
            'heroImage' => array_merge(['nullable', 'string', 'max:2048', 'regex:'.Fragrance::IMAGE_REFERENCE_REGEX], $publishing ? ['required'] : []),
            'accentTone' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'featured' => ['boolean'],
            'sortOrder' => ['required', 'integer', 'min:1', 'max:10000'],
            'status' => ['required', Rule::in([Collection::STATUS_PUBLISHED, Collection::STATUS_DRAFT])],
            'assignedProductIds' => ['array', 'max:500'],
            'assignedProductIds.*' => ['integer', Rule::exists('products', 'id')->whereNull('deleted_at')],
        ];
    }

    public function messages(): array
    {
        return [
            'slug.unique' => 'This collection slug is already in use.',
            'subtitle.required' => 'Editorial subtitle is required to publish.',
            'description.required' => 'Collection description (min 15 characters) is required to publish.',
            'description.min' => 'Collection description (min 15 characters) is required to publish.',
            'editorialStory.required' => 'Editorial story (min 20 characters) is required to publish.',
            'editorialStory.min' => 'Editorial story (min 20 characters) is required to publish.',
            'heroImage.required' => 'Cover image is required before publishing to storefront.',
            'slug.regex' => 'Use lowercase letters, numbers, and hyphens only.',
            'accentTone.regex' => 'Enter a valid 6-digit hex color (e.g. #9E7B4F).',
            'heroImage.regex' => 'Images must be uploaded files, /images/… paths or https:// URLs.',
        ];
    }
}
