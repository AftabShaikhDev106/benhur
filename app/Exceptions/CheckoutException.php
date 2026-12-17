<?php

namespace App\Exceptions;

use RuntimeException;

/** A checkout that cannot proceed for a reason the client should see. */
class CheckoutException extends RuntimeException {}
