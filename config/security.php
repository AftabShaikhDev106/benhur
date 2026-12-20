<?php

return [
    /*
    | Content-Security-Policy (audit S5, TD-057): report (default) sends
    | Content-Security-Policy-Report-Only — nothing is blocked, violations are
    | logged via /csp-report; enforce blocks; off sends nothing. Switch to
    | enforce after a clean report-only period on staging.
    */
    'csp_mode' => env('CSP_MODE', 'report'),
];
