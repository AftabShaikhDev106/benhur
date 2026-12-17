<?php

namespace Tests\Unit;

use App\Support\Money;
use PHPUnit\Framework\TestCase;

class MoneyTest extends TestCase
{
    public function test_converts_decimal_strings_and_numbers_to_minor_units(): void
    {
        $this->assertSame(1250050, Money::toMinor('12500.50'));
        $this->assertSame(1250050, Money::toMinor('12500.5'));
        $this->assertSame(1250000, Money::toMinor('12500'));
        $this->assertSame(1250000, Money::toMinor(12500));
        $this->assertSame(10, Money::toMinor(0.1));
        $this->assertSame(-450, Money::toMinor('-4.50'));
    }

    public function test_formats_minor_units_as_decimal_strings(): void
    {
        $this->assertSame('12500.50', Money::toDecimal(1250050));
        $this->assertSame('0.05', Money::toDecimal(5));
        $this->assertSame('-4.50', Money::toDecimal(-450));
    }

    public function test_rejects_non_numeric_input(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        Money::toMinor('12,500');
    }
}
