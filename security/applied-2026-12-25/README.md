# applied-2026-12-25 — ডাটাবেস v67 ও v68 (লাইভ)

| ফাইল | কী |
|---|---|
| `v67_block_aware_community.sql` | কমিউনিটি তালিকা/উত্তরে ব্লক-করা ইউজার লুকানো (লাইভ) |
| `BACKUP_v67_comm_functions_before.sql` | v67-এর আগের ফাংশন (ফেরার জন্য) |
| `v67_ROLLBACK.sql`, `v67_TEST_rolled_back.sql` | রোলব্যাক ও রোলব্যাক-টেস্ট |
| `v68_courses_bookclub_boards_experts.sql` | নতুন ধরন: course, bookclub, board, expert + lesson/done/card এন্ট্রি, নতুন ফাংশন `comm_search`, `comm_update`, `comm_card_move`, `comm_entry_delete` (লাইভ, migration `v68_courses_bookclub_boards_experts`) |
| `BACKUP_v68_comm_functions_before.sql` | v68-এর আগের ফাংশন |
| `v68_ROLLBACK.sql` | ফেরার নিয়ম: আগে BACKUP ফাইল চালান, তারপর এটা। এটা নতুন ধরনের সব সারি মুছে দেয়। |
| `v68_TEST_block.sql`, `v68_TEST_RESULT.txt` | রোলব্যাক-টেস্ট (৭০ চেক) ও তার ফল |

নিয়ম: নতুন ধরনের আইটেম সবার জন্য দেখা যায় (course/bookclub/expert সবসময় public, board private হতে পারে); গ্রুপের ভেতরে course/bookclub/expert বানানো যায় না; ব্লক-করা ইউজারের এন্ট্রি লুকানো; helper ফাংশন অ্যাপ থেকে ডাকা যায় না; `anon` কিছু ডাকতে পারে না।
**যাচাই হয়নি:** আসল ফোন/আসল ব্যবহারকারীর সাথে।
