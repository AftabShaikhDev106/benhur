<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CustomerDirectory;
use Inertia\Inertia;
use Inertia\Response;

/** Read-only client directory (tier rules are an open owner decision — no edits yet). */
class CustomerController extends Controller
{
    public function index(CustomerDirectory $customers): Response
    {
        return Inertia::render('admin/AdminCustomersPage', [
            'customers' => $customers->all(),
        ]);
    }
}
