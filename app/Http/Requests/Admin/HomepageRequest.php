<?php

namespace App\Http\Requests\Admin;

use App\Models\Product;
use App\Support\Fragrance;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validates the whole homepage document (`settings.homepage`), matching the
 * frontend `HomepageConfig` type and the fixed section registry
 * (resources/js/components/storefront/home/sectionRegistry.tsx).
 */
class HomepageRequest extends FormRequest
{
    public const SECTION_KEYS = [
        'hero', 'brandIntro', 'featuredFragrances', 'newArrivals', 'bestsellers',
        'collectionShowcase', 'editorialCampaign', 'cataloguePreview', 'brandPhilosophy', 'newsletter',
    ];

    /** Internal path ("/fragrances", "/collections/x", "/search?q=…") or https URL — never javascript:/data:. */
    public const LINK_REGEX = '/^(\/(?!\/)[A-Za-z0-9\-._~\/?#=&%+]*|https:\/\/[^\s<>"]+)$/';

    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    public function rules(): array
    {
        $text = fn (int $max, bool $required = true) => [$required ? 'required' : 'nullable', 'string', "max:{$max}"];
        $link = fn (bool $required = true) => [$required ? 'required' : 'nullable', 'string', 'max:2048', 'regex:'.self::LINK_REGEX];
        $image = ['required', 'string', 'max:2048', 'regex:'.Fragrance::IMAGE_REFERENCE_REGEX];
        $products = ['present', 'array', 'max:12'];
        $productId = ['distinct', 'integer', Rule::exists('products', 'id')->where('status', Product::STATUS_PUBLISHED)->whereNull('deleted_at')];

        return [
            'announcementBar.enabled' => ['required', 'boolean'],
            'announcementBar.text' => $text(160),
            'announcementBar.linkLabel' => $text(40, false),
            'announcementBar.linkHref' => $link(false),

            'hero.eyebrow' => $text(80, false),
            'hero.heading' => $text(120),
            'hero.description' => $text(400, false),
            'hero.ctaLabel' => $text(40),
            'hero.ctaHref' => $link(),
            'hero.secondaryCtaLabel' => $text(40, false),
            'hero.secondaryCtaHref' => $link(false),
            'hero.desktopImage' => $image,
            'hero.mobileImage' => $image,

            'brandIntro.eyebrow' => $text(80, false),
            'brandIntro.heading' => $text(120),
            'brandIntro.body' => $text(1200),

            'editorialCampaign.eyebrow' => $text(80, false),
            'editorialCampaign.heading' => $text(120),
            'editorialCampaign.description' => $text(400, false),
            'editorialCampaign.ctaLabel' => $text(40),
            'editorialCampaign.ctaHref' => $link(),
            'editorialCampaign.image' => $image,

            'brandPhilosophy.eyebrow' => $text(80, false),
            'brandPhilosophy.heading' => $text(120),
            'brandPhilosophy.pillars' => ['required', 'array', 'min:1', 'max:6'],
            'brandPhilosophy.pillars.*.title' => $text(80),
            'brandPhilosophy.pillars.*.description' => $text(400),

            'featuredProductIds' => $products,
            'featuredProductIds.*' => $productId,
            'bestsellerProductIds' => $products,
            'bestsellerProductIds.*' => $productId,
            'newArrivalProductIds' => $products,
            'newArrivalProductIds.*' => $productId,

            'sections' => ['required', 'array', 'size:'.count(self::SECTION_KEYS)],
            'sections.*.id' => ['required', 'distinct', Rule::in(self::SECTION_KEYS)],
            'sections.*.label' => $text(80),
            'sections.*.enabled' => ['required', 'boolean'],
            'sections.*.order' => ['required', 'integer', 'min:1', 'max:'.count(self::SECTION_KEYS)],
        ];
    }

    public function messages(): array
    {
        return [
            '*.regex' => 'Use an internal path such as /fragrances or an https:// address.',
            '*.*.regex' => 'Use an internal path such as /fragrances or an https:// address.',
            'hero.desktopImage.regex' => 'Images must be uploaded files, /images/… paths or https:// URLs.',
            'hero.mobileImage.regex' => 'Images must be uploaded files, /images/… paths or https:// URLs.',
            'editorialCampaign.image.regex' => 'Images must be uploaded files, /images/… paths or https:// URLs.',
            '*.*.exists' => 'Only published fragrances can be curated on the homepage.',
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            $orders = collect($this->input('sections', []))->pluck('order')->map(fn ($o) => (int) $o);
            if ($orders->unique()->count() !== $orders->count()) {
                $validator->errors()->add('sections', 'Each section needs a distinct position.');
            }
        }];
    }

    /** Normalised document to persist (only known keys; ids as strings; sections sorted 1..n). */
    public function document(): array
    {
        $d = $this->validated();
        $ids = fn (string $k) => array_values(array_map('strval', $d[$k] ?? []));
        $trim = fn ($v) => is_string($v) ? trim($v) : $v;
        $clean = fn (array $a) => array_map($trim, $a);

        $sections = collect($d['sections'])->sortBy('order')->values()
            ->map(fn ($s, $i) => ['id' => $s['id'], 'label' => trim($s['label']), 'enabled' => (bool) $s['enabled'], 'order' => $i + 1])
            ->all();

        return [
            'announcementBar' => ['enabled' => (bool) $d['announcementBar']['enabled']] + $clean(array_replace(['text' => '', 'linkLabel' => '', 'linkHref' => ''], array_map(fn ($v) => $v ?? '', array_diff_key($d['announcementBar'], ['enabled' => 1])))),
            'hero' => $clean(array_replace(['eyebrow' => '', 'description' => '', 'secondaryCtaLabel' => '', 'secondaryCtaHref' => ''], array_map(fn ($v) => $v ?? '', $d['hero']))),
            'brandIntro' => $clean(array_replace(['eyebrow' => ''], array_map(fn ($v) => $v ?? '', $d['brandIntro']))),
            'editorialCampaign' => $clean(array_replace(['eyebrow' => '', 'description' => ''], array_map(fn ($v) => $v ?? '', $d['editorialCampaign']))),
            'brandPhilosophy' => [
                'eyebrow' => trim((string) ($d['brandPhilosophy']['eyebrow'] ?? '')),
                'heading' => trim($d['brandPhilosophy']['heading']),
                'pillars' => array_values(array_map(fn ($p) => ['title' => trim($p['title']), 'description' => trim($p['description'])], $d['brandPhilosophy']['pillars'])),
            ],
            'featuredProductIds' => $ids('featuredProductIds'),
            'bestsellerProductIds' => $ids('bestsellerProductIds'),
            'newArrivalProductIds' => $ids('newArrivalProductIds'),
            'sections' => $sections,
        ];
    }
}
