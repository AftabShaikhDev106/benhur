<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\ImageStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * File-upload endpoint used by the product/collection/homepage editors.
 * Returns JSON (an upload is not a page visit); the editors then submit the
 * returned URL with the form through Inertia like any other field.
 */
class ImageUploadController extends Controller
{
    public function __invoke(Request $request, ImageStorage $images): JsonResponse
    {
        $data = $request->validate([
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp',
                'max:8192', 'dimensions:min_width=200,min_height=200,max_width=8000,max_height=8000'],
            'folder' => ['required', Rule::in(['products', 'collections', 'homepage'])],
        ]);

        try {
            $url = $images->store($data['image'], $data['folder']);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['image' => [$e->getMessage()]]], 422);
        }

        return response()->json(['url' => $url], 201);
    }
}
