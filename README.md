# FairRate: Money Changer Rate Check

Enter a money changer's rate for dollar, riyal, dirham, pound or euro and see whether it is fair against the mid-market rate, and how much you would lose. What you type stays in your browser.

## Use it

Needs PHP 8.1+ with curl. Put the folder on a PHP host (or run `php -S localhost:8000` inside it) and open `index.html`. The script writes small cache/rate-limit files to `data/` next to it.

Try the hosted version: **[FarSec FairRate: Money Changer Rate Check](https://farsec.com.pk/fair-rate.html)**.

## Files

- `index.html`: the page
- `fairrate.js`: the logic
- `rates.php`: the small server endpoint

## Limits

This is a quick self-check, not a full assessment. For an expert review see [FarSec services](https://farsec.com.pk/services.html).

## About

Built and maintained by [FarSec Cyber Security](https://farsec.com.pk): security, IT and AI automation for businesses in Pakistan, the Gulf and worldwide. More free tools: [farsec.com.pk/free-tools.html](https://farsec.com.pk/free-tools.html).

## Licence

MIT
