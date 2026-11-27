import type { Language } from './i18n'

/**
 * Khmer wording for messages that are written in English where they are raised: in the
 * server, the database and shared rules. A message missing here is shown in English.
 * `tests/unit/errors-km.test.ts` checks that none is missing.
 */
export const KHMER_MESSAGES: Record<string, string> = {
  // Form checks
  'Enter a valid amount': 'សូមបញ្ចូលចំនួនទឹកប្រាក់ឱ្យបានត្រឹមត្រូវ',
  'Enter an amount of zero or more': 'សូមបញ្ចូលចំនួនចាប់ពីសូន្យឡើងទៅ',
  'Enter an amount': 'សូមបញ្ចូលចំនួនទឹកប្រាក់',
  'Amount must be greater than zero': 'ចំនួនទឹកប្រាក់ត្រូវតែធំជាងសូន្យ',
  'Choose a date': 'សូមជ្រើសរើសកាលបរិច្ឆេទ',
  'Choose a valid date': 'សូមជ្រើសរើសកាលបរិច្ឆេទឱ្យបានត្រឹមត្រូវ',
  'Choose a month': 'សូមជ្រើសរើសខែ',
  'Choose an option': 'សូមជ្រើសរើសជម្រើសមួយ',
  'Choose a currency': 'សូមជ្រើសរើសរូបិយប័ណ្ណ',
  'Enter a description': 'សូមបញ្ចូលការពិពណ៌នា',
  'Enter an account name': 'សូមបញ្ចូលឈ្មោះគណនី',
  'Enter a category name': 'សូមបញ្ចូលឈ្មោះប្រភេទ',
  'Enter a goal name': 'សូមបញ្ចូលឈ្មោះគោលដៅ',
  'Enter a name': 'សូមបញ្ចូលឈ្មោះ',
  'Enter your name': 'សូមបញ្ចូលឈ្មោះរបស់អ្នក',
  'Keep notes under 1,000 characters': 'កំណត់ចំណាំត្រូវតិចជាង ១,០០០ តួអក្សរ',
  'Keep the note under 200 characters': 'កំណត់ចំណាំត្រូវតិចជាង ២០០ តួអក្សរ',
  'Choose an account': 'សូមជ្រើសរើសគណនី',
  'Choose a category': 'សូមជ្រើសរើសប្រភេទ',
  'Choose a destination account': 'សូមជ្រើសរើសគណនីទទួល',
  'Choose two different accounts.': 'សូមជ្រើសរើសគណនីពីរផ្សេងគ្នា។',
  'Choose two different accounts': 'សូមជ្រើសរើសគណនីពីរផ្សេងគ្នា',
  'Transfers do not have a category': 'ការផ្ទេរប្រាក់មិនមានប្រភេទទេ',
  'Only transfers have a destination': 'មានតែការផ្ទេរប្រាក់ទេដែលមានគណនីទទួល',
  'Enter the amount received': 'សូមបញ្ចូលចំនួនដែលទទួលបាន',
  'Use a whole number': 'សូមប្រើលេខគត់',
  'At least 1': 'យ៉ាងតិច ១',
  'At most 52': 'យ៉ាងច្រើន ៥២',
  'End date must be on or after the start date': 'ថ្ងៃបញ្ចប់ត្រូវតែនៅថ្ងៃ ឬក្រោយថ្ងៃចាប់ផ្ដើម',
  'Enter a valid rate': 'សូមបញ្ចូលអត្រាឱ្យបានត្រឹមត្រូវ',
  'Rate must be greater than zero': 'អត្រាត្រូវតែធំជាងសូន្យ',
  'Choose two currencies': 'សូមជ្រើសរើសរូបិយប័ណ្ណពីរផ្សេងគ្នា',
  'Unknown notification': 'រកមិនឃើញការជូនដំណឹងនេះ',
  'Nothing to import': 'គ្មានអ្វីត្រូវនាំចូលទេ',
  'Type DELETE to confirm': 'វាយពាក្យ DELETE ដើម្បីបញ្ជាក់',
  'Enter your password': 'សូមបញ្ចូលពាក្យសម្ងាត់របស់អ្នក',
  'Use at most 200 characters': 'ប្រើយ៉ាងច្រើន ២០០ តួអក្សរ',
  'Enter a valid email address': 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលឱ្យបានត្រឹមត្រូវ',
  'Enter a password': 'សូមបញ្ចូលពាក្យសម្ងាត់',
  'Use at least 8 characters': 'ប្រើយ៉ាងតិច ៨ តួអក្សរ',
  'Use at most 72 characters': 'ប្រើយ៉ាងច្រើន ៧២ តួអក្សរ',
  'Include a letter': 'ត្រូវមានអក្សរឡាតាំងយ៉ាងតិចមួយ',
  'Include a number': 'ត្រូវមានលេខយ៉ាងតិចមួយ',
  'Passwords do not match': 'ពាក្យសម្ងាត់មិនដូចគ្នាទេ',

  // Rules about records
  'A withdrawal cannot be larger than the amount saved in this goal.':
    'ការដកប្រាក់មិនអាចលើសពីចំនួនដែលបានសន្សំក្នុងគោលដៅនេះទេ។',
  'A withdrawal cannot be larger than the amount saved.': 'ការដកប្រាក់មិនអាចលើសពីចំនួនដែលបានសន្សំទេ។',
  'That account could not be found.': 'រកមិនឃើញគណនីនោះទេ។',
  'That category could not be found.': 'រកមិនឃើញប្រភេទនោះទេ។',
  'That budget could not be found.': 'រកមិនឃើញថវិកានោះទេ។',
  'That goal could not be found.': 'រកមិនឃើញគោលដៅនោះទេ។',
  'That contribution could not be found.': 'រកមិនឃើញការដាក់ប្រាក់នោះទេ។',
  'That schedule could not be found.': 'រកមិនឃើញកាលវិភាគនោះទេ។',
  'That transaction could not be found.': 'រកមិនឃើញប្រតិបត្តិការនោះទេ។',
  'That rate could not be found.': 'រកមិនឃើញអត្រានោះទេ។',
  'That record could not be found.': 'រកមិនឃើញកំណត់ត្រានោះទេ។',
  'You already have an account with this name.': 'អ្នកមានគណនីឈ្មោះនេះរួចហើយ។',
  'The currency cannot change once an account has transactions.':
    'មិនអាចប្ដូររូបិយប័ណ្ណបានទេ ក្រោយពេលគណនីមានប្រតិបត្តិការ។',
  'This account has history. Archive it instead of deleting it.':
    'គណនីនេះមានប្រវត្តិ។ សូមទុកក្នុងបណ្ណសារជំនួសការលុប។',
  'A category cannot switch between income and expense.': 'ប្រភេទមិនអាចប្ដូររវាងចំណូល និងចំណាយបានទេ។',
  'You already have a category with this name.': 'អ្នកមានប្រភេទឈ្មោះនេះរួចហើយ។',
  'An active category already uses this name.': 'មានប្រភេទកំពុងប្រើឈ្មោះនេះរួចហើយ។',
  'Budgets apply to expense categories.': 'ថវិកាប្រើសម្រាប់តែប្រភេទចំណាយប៉ុណ្ណោះ។',
  'Budgets apply to your expense categories.': 'ថវិកាប្រើសម្រាប់តែប្រភេទចំណាយរបស់អ្នកប៉ុណ្ណោះ។',
  'This change would leave the goal with less than nothing saved.':
    'ការកែប្រែនេះនឹងធ្វើឱ្យប្រាក់សន្សំក្នុងគោលដៅតិចជាងសូន្យ។',
  'The currency cannot change once a goal has contributions.':
    'មិនអាចប្ដូររូបិយប័ណ្ណបានទេ ក្រោយពេលគោលដៅមានការដាក់ប្រាក់។',
  'Restore the account before resuming this schedule.': 'សូមស្ដារគណនីវិញ មុននឹងបន្តកាលវិភាគនេះ។',
  'A rate for this pair already starts on that date.':
    'មានអត្រាសម្រាប់គូរូបិយប័ណ្ណនេះ ចាប់ផ្ដើមនៅថ្ងៃនោះរួចហើយ។',
  'Every budget from last month is already here.': 'ថវិកាទាំងអស់ពីខែមុនមាននៅទីនេះរួចហើយ។',
  'Only transfers can have a destination account.': 'មានតែការផ្ទេរប្រាក់ទេដែលអាចមានគណនីទទួល។',
  'A transfer needs a destination account.': 'ការផ្ទេរប្រាក់ត្រូវការគណនីទទួល។',
  'A transfer needs two different accounts.': 'ការផ្ទេរប្រាក់ត្រូវការគណនីពីរផ្សេងគ្នា។',
  'Same-currency transfers must receive the amount sent.':
    'ការផ្ទេរក្នុងរូបិយប័ណ្ណដូចគ្នា ត្រូវទទួលបានចំនួនស្មើនឹងចំនួនដែលបានផ្ញើ។',
  'Too many rows.': 'ជួរច្រើនពេក។',
  'Too many occurrences.': 'ការកើតឡើងច្រើនពេក។',
  'Your profile is missing. Check that the database migrations have run.':
    'រកមិនឃើញប្រវត្តិរូបរបស់អ្នក។ សូមពិនិត្យថា migrations របស់មូលដ្ឋានទិន្នន័យបានដំណើរការហើយ។',
  'Setup is already complete.': 'ការរៀបចំបានបញ្ចប់រួចហើយ។',
  'That already exists.': 'វាមានរួចហើយ។',
  'A related record is missing or in use.': 'កំណត់ត្រាពាក់ព័ន្ធមួយបាត់ ឬកំពុងត្រូវបានប្រើ។',
  'Some values are not allowed.': 'តម្លៃមួយចំនួនមិនត្រូវបានអនុញ្ញាត។',
  'You do not have access to that.': 'អ្នកគ្មានសិទ្ធិចូលប្រើវាទេ។',
  'The database is missing the latest update. Apply the new migrations, then try again.':
    'មូលដ្ឋានទិន្នន័យមិនទាន់បានធ្វើបច្ចុប្បន្នភាពចុងក្រោយទេ។ សូមអនុវត្ត migrations ថ្មី រួចព្យាយាមម្ដងទៀត។',

  // Files
  'Receipts must be 4 MB or smaller.': 'បង្កាន់ដៃត្រូវមានទំហំ 4 MB ឬតូចជាងនេះ។',
  'In the demo, receipts must be 400 KB or smaller.':
    'ក្នុងកន្លែងសាកល្បង បង្កាន់ដៃត្រូវមានទំហំ 400 KB ឬតូចជាងនេះ។',
  'Upload a JPEG, PNG, WebP or PDF file.': 'សូមបង្ហោះឯកសារ JPEG, PNG, WebP ឬ PDF។',
  'The receipt could not be uploaded.': 'មិនអាចបង្ហោះបង្កាន់ដៃបានទេ។',
  'That receipt is not available.': 'រកមិនឃើញបង្កាន់ដៃនោះទេ។',
  'Receipts could not be removed. Try again.': 'មិនអាចលុបបង្កាន់ដៃបានទេ។ សូមព្យាយាមម្ដងទៀត។',
  'Choose a file to upload.': 'សូមជ្រើសរើសឯកសារដើម្បីបង្ហោះ។',
  'The file could not be read.': 'មិនអាចអានឯកសារបានទេ។',
  'Browser storage is full. Remove a receipt or reset the demo.':
    'ទំហំផ្ទុកក្នុងកម្មវិធីរុករកពេញហើយ។ សូមលុបបង្កាន់ដៃមួយ ឬកំណត់ការសាកល្បងឡើងវិញ។',
  'Choose a CSV file smaller than 1 MB.': 'សូមជ្រើសរើសឯកសារ CSV ដែលតូចជាង 1 MB។',
  'The file has an unclosed quoted value.': 'ឯកសារមានតម្លៃក្នុងសញ្ញាសម្រង់ដែលមិនបានបិទ។',
  'The file has no data rows.': 'ឯកសារគ្មានជួរទិន្នន័យទេ។',
  'Unrecognised date': 'មិនស្គាល់ទម្រង់កាលបរិច្ឆេទ',

  // Sign-in and requests
  'Incorrect email or password.': 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។',
  'Confirm your email address first. Check your inbox for the link.':
    'សូមបញ្ជាក់អាសយដ្ឋានអ៊ីមែលរបស់អ្នកជាមុនសិន។ ពិនិត្យប្រអប់សំបុត្រដើម្បីរកតំណ។',
  'Too many attempts. Wait a moment and try again.': 'ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំបន្តិច រួចព្យាយាមម្ដងទៀត។',
  'Too many emails were requested. Wait a while and try again.':
    'បានស្នើអ៊ីមែលច្រើនពេក។ សូមរង់ចាំមួយរយៈ រួចព្យាយាមម្ដងទៀត។',
  'Choose a stronger password.': 'សូមជ្រើសរើសពាក្យសម្ងាត់ដែលរឹងមាំជាងនេះ។',
  'Choose a password you have not just used.': 'សូមជ្រើសរើសពាក្យសម្ងាត់ដែលអ្នកមិនទើបតែបានប្រើ។',
  'New registrations are turned off.': 'ការចុះឈ្មោះថ្មីត្រូវបានបិទ។',
  'Could not reach the server. Check your connection.':
    'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យការតភ្ជាប់របស់អ្នក។',
  'Something went wrong. Please try again.': 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្ដងទៀត។',
  'Supabase is not configured on this server.': 'ម៉ាស៊ីនមេនេះមិនទាន់បានកំណត់ Supabase ទេ។',
  'Sign in to continue.': 'សូមចូលគណនីដើម្បីបន្ត។',
  'Too many requests. Wait a moment and try again.': 'មានសំណើច្រើនពេក។ សូមរង់ចាំបន្តិច រួចព្យាយាមម្ដងទៀត។',
  'Invalid request.': 'សំណើមិនត្រឹមត្រូវ។',
  'The request body could not be read.': 'មិនអាចអានទិន្នន័យសំណើបានទេ។',
  'Not found.': 'រកមិនឃើញ។',
  'Cross-origin request refused.': 'សំណើពីប្រភពផ្សេងត្រូវបានបដិសេធ។',
  'The request size is missing.': 'សំណើមិនបានបញ្ជាក់ទំហំ។',
  'That request is too large.': 'សំណើនោះធំពេក។',
  'That password is not correct.': 'ពាក្យសម្ងាត់នោះមិនត្រឹមត្រូវទេ។',
  'Enter your current password': 'សូមបញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្ន',
  'Your current password is not correct.': 'ពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នកមិនត្រឹមត្រូវទេ។',
  'Check the date and time on your device.': 'សូមពិនិត្យកាលបរិច្ឆេទ និងម៉ោងលើឧបករណ៍របស់អ្នក។',
}

type Say = (message: string) => string
const kinds: Record<string, string> = { income: 'ចំណូល', expense: 'ចំណាយ' }

/** Messages that carry a name or number from the record concerned. */
const PATTERNS: [RegExp, (parts: string[], say: Say) => string][] = [
  [/^Row (\d+): (.+)$/, ([row, rest], say) => `ជួរទី ${row}៖ ${say(rest!)}`],
  [
    /^(.+) is archived\. Restore it to record new activity\.$/,
    ([name]) => `${name} ស្ថិតក្នុងបណ្ណសារ។ សូមស្ដារវាវិញ ដើម្បីកត់ត្រាសកម្មភាពថ្មី។`,
  ],
  [
    /^Choose an (income|expense) category for this (?:income|expense)\.$/,
    ([kind]) => `សូមជ្រើសរើសប្រភេទ${kinds[kind!]}សម្រាប់${kinds[kind!]}នេះ។`,
  ],
  [
    /^Enter the amount received in ([A-Z]{3})\.$/,
    ([currency]) => `សូមបញ្ចូលចំនួនដែលទទួលបានជា ${currency}។`,
  ],
  [
    /^([A-Z]{3}) amounts cannot have decimals\.$/,
    ([currency]) => `ចំនួនទឹកប្រាក់ ${currency} មិនអាចមានខ្ទង់ទសភាគទេ។`,
  ],
  [
    /^([A-Z]{3}) amounts can have at most (\d+) decimal places\.$/,
    ([currency, places]) => `ចំនួនទឹកប្រាក់ ${currency} អាចមានខ្ទង់ទសភាគយ៉ាងច្រើន ${places}។`,
  ],
  [/^Keep this under (\d+) characters$/, ([max]) => `ត្រូវតិចជាង ${max} តួអក្សរ`],
  [/^Import at most (\d+) rows at a time$/, ([max]) => `នាំចូលយ៉ាងច្រើន ${max} ជួរក្នុងម្ដង`],
  [/^Missing required column: (.+)\.$/, ([columns]) => `ខ្វះជួរឈរដែលចាំបាច់៖ ${columns}។`],
  [/^Unknown type "(.*)"$/, ([type]) => `មិនស្គាល់ប្រភេទ "${type}"`],
  [/^No account named "(.*)"$/, ([name]) => `គ្មានគណនីឈ្មោះ "${name}"`],
  [
    /^No (income|expense) category named "(.*)"$/,
    ([kind, name]) => `គ្មានប្រភេទ${kinds[kind!]}ឈ្មោះ "${name}"`,
  ],
]

export function localizeMessage(message: string, language: Language): string {
  if (language !== 'km') return message
  const known = KHMER_MESSAGES[message]
  if (known) return known
  for (const [pattern, translate] of PATTERNS) {
    const match = pattern.exec(message)
    if (match) return translate(match.slice(1), (inner) => localizeMessage(inner, language))
  }
  return message
}
