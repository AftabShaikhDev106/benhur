<?php

namespace App\Support;

/** Controlled vocabularies shared with resources/js/types (FragranceFamily, …). */
final class Fragrance
{
    public const FAMILIES = ['Amber & Oriental', 'Floral', 'Woody', 'Citrus & Fresh', 'Leather & Oud', 'Aromatic Chypre'];

    public const AUDIENCES = ['Unisex', 'Feminine', 'Masculine'];

    public const CONCENTRATIONS = ['Extrait de Parfum', 'Eau de Parfum', 'Eau de Toilette', 'Eau de Cologne'];

    public const LONGEVITY = ['Moderate (5–7 hrs)', 'Long-Lasting (8–10 hrs)', 'Eternal (12+ hrs)'];

    public const SILLAGE = ['Intimate', 'Moderate', 'Enveloping', 'Radiant'];

    /** Image references accepted from forms: bundled assets, uploaded files or absolute HTTPS URLs. Never Data URLs. */
    public const IMAGE_REFERENCE_REGEX = '#^(/images/[A-Za-z0-9._/-]+|/storage/[A-Za-z0-9._/-]+|https://\S+)$#';
}
