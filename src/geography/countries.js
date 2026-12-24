import { CURRENCIES } from "../config/constants.js";
import { escapeHtml } from "../core/security.js";

// Each tuple: [countryName, singleCallingCode, iso2, defaultCurrency]
// Multi-code territories are expanded into discrete entries so phone validation
// always receives one clean E.164 calling code.
export const countries = [
  ["Afghanistan", "93", "AF", "USD"], ["Albania", "355", "AL", "EUR"], ["Algeria", "213", "DZ", "USD"],
  ["Andorra", "376", "AD", "EUR"], ["Angola", "244", "AO", "USD"], ["Antigua and Barbuda", "1-268", "AG", "USD"],
  ["Argentina", "54", "AR", "USD"], ["Armenia", "374", "AM", "USD"], ["Australia", "61", "AU", "AUD"],
  ["Austria", "43", "AT", "EUR"], ["Azerbaijan", "994", "AZ", "USD"],
  ["Bahamas", "1-242", "BS", "USD"], ["Bahrain", "973", "BH", "USD"], ["Bangladesh", "880", "BD", "USD"],
  ["Barbados", "1-246", "BB", "USD"], ["Belarus", "375", "BY", "USD"], ["Belgium", "32", "BE", "EUR"],
  ["Belize", "501", "BZ", "USD"], ["Benin", "229", "BJ", "USD"], ["Bhutan", "975", "BT", "USD"],
  ["Bolivia", "591", "BO", "USD"], ["Bosnia and Herzegovina", "387", "BA", "EUR"], ["Botswana", "267", "BW", "BWP"],
  ["Brazil", "55", "BR", "USD"], ["Brunei", "673", "BN", "USD"], ["Bulgaria", "359", "BG", "EUR"],
  ["Burkina Faso", "226", "BF", "USD"], ["Burundi", "257", "BI", "USD"],
  ["Cambodia", "855", "KH", "USD"], ["Cameroon", "237", "CM", "USD"], ["Canada", "1", "CA", "CAD"],
  ["Cape Verde", "238", "CV", "USD"], ["Central African Republic", "236", "CF", "USD"], ["Chad", "235", "TD", "USD"],
  ["Chile", "56", "CL", "USD"], ["China", "86", "CN", "USD"], ["Colombia", "57", "CO", "USD"],
  ["Comoros", "269", "KM", "USD"], ["Congo (Republic)", "242", "CG", "USD"], ["Congo (DR)", "243", "CD", "USD"],
  ["Costa Rica", "506", "CR", "USD"], ["Côte d'Ivoire", "225", "CI", "USD"], ["Croatia", "385", "HR", "EUR"],
  ["Cuba", "53", "CU", "USD"], ["Cyprus", "357", "CY", "EUR"], ["Czechia", "420", "CZ", "EUR"],
  ["Denmark", "45", "DK", "EUR"], ["Djibouti", "253", "DJ", "USD"], ["Dominica", "1-767", "DM", "USD"],
  ["Dominican Republic (809)", "1-809", "DO", "USD"],
  ["Dominican Republic (829)", "1-829", "DO", "USD"],
  ["Dominican Republic (849)", "1-849", "DO", "USD"],
  ["Ecuador", "593", "EC", "USD"], ["Egypt", "20", "EG", "USD"], ["El Salvador", "503", "SV", "USD"],
  ["Equatorial Guinea", "240", "GQ", "USD"], ["Eritrea", "291", "ER", "USD"], ["Estonia", "372", "EE", "EUR"],
  ["Eswatini", "268", "SZ", "ZAR"], ["Ethiopia", "251", "ET", "USD"],
  ["Fiji", "679", "FJ", "USD"], ["Finland", "358", "FI", "EUR"], ["France", "33", "FR", "EUR"],
  ["Gabon", "241", "GA", "USD"], ["Gambia", "220", "GM", "USD"], ["Georgia", "995", "GE", "USD"],
  ["Germany", "49", "DE", "EUR"], ["Ghana", "233", "GH", "GHS"], ["Greece", "30", "GR", "EUR"],
  ["Grenada", "1-473", "GD", "USD"], ["Guatemala", "502", "GT", "USD"], ["Guinea", "224", "GN", "USD"],
  ["Guinea-Bissau", "245", "GW", "USD"], ["Guyana", "592", "GY", "USD"],
  ["Haiti", "509", "HT", "USD"], ["Honduras", "504", "HN", "USD"], ["Hong Kong", "852", "HK", "USD"],
  ["Hungary", "36", "HU", "EUR"],
  ["Iceland", "354", "IS", "EUR"], ["India", "91", "IN", "INR"], ["Indonesia", "62", "ID", "USD"],
  ["Iran", "98", "IR", "USD"], ["Iraq", "964", "IQ", "USD"], ["Ireland", "353", "IE", "EUR"],
  ["Israel", "972", "IL", "USD"], ["Italy", "39", "IT", "EUR"],
  ["Jamaica (876)", "1-876", "JM", "USD"], ["Jamaica (658)", "1-658", "JM", "USD"],
  ["Japan", "81", "JP", "USD"], ["Jordan", "962", "JO", "USD"],
  ["Kazakhstan", "7", "KZ", "USD"], ["Kenya", "254", "KE", "KES"], ["Kiribati", "686", "KI", "AUD"],
  ["Kosovo", "383", "XK", "EUR"], ["Kuwait", "965", "KW", "USD"], ["Kyrgyzstan", "996", "KG", "USD"],
  ["Laos", "856", "LA", "USD"], ["Latvia", "371", "LV", "EUR"], ["Lebanon", "961", "LB", "USD"],
  ["Lesotho", "266", "LS", "ZAR"], ["Liberia", "231", "LR", "USD"], ["Libya", "218", "LY", "USD"],
  ["Liechtenstein", "423", "LI", "EUR"], ["Lithuania", "370", "LT", "EUR"], ["Luxembourg", "352", "LU", "EUR"],
  ["Macau", "853", "MO", "USD"], ["Madagascar", "261", "MG", "USD"], ["Malawi", "265", "MW", "USD"],
  ["Malaysia", "60", "MY", "USD"], ["Maldives", "960", "MV", "USD"], ["Mali", "223", "ML", "USD"],
  ["Malta", "356", "MT", "EUR"], ["Marshall Islands", "692", "MH", "USD"], ["Mauritania", "222", "MR", "USD"],
  ["Mauritius", "230", "MU", "USD"], ["Mexico", "52", "MX", "USD"], ["Micronesia", "691", "FM", "USD"],
  ["Moldova", "373", "MD", "EUR"], ["Monaco", "377", "MC", "EUR"], ["Mongolia", "976", "MN", "USD"],
  ["Montenegro", "382", "ME", "EUR"], ["Morocco", "212", "MA", "USD"], ["Mozambique", "258", "MZ", "USD"],
  ["Myanmar", "95", "MM", "USD"],
  ["Namibia", "264", "NA", "NAD"], ["Nauru", "674", "NR", "AUD"], ["Nepal", "977", "NP", "USD"],
  ["Netherlands", "31", "NL", "EUR"], ["New Zealand", "64", "NZ", "AUD"], ["Nicaragua", "505", "NI", "USD"],
  ["Niger", "227", "NE", "USD"], ["Nigeria", "234", "NG", "NGN"], ["North Korea", "850", "KP", "USD"],
  ["North Macedonia", "389", "MK", "EUR"], ["Norway", "47", "NO", "EUR"],
  ["Oman", "968", "OM", "USD"],
  ["Pakistan", "92", "PK", "USD"], ["Palau", "680", "PW", "USD"], ["Palestine", "970", "PS", "USD"],
  ["Panama", "507", "PA", "USD"], ["Papua New Guinea", "675", "PG", "USD"], ["Paraguay", "595", "PY", "USD"],
  ["Peru", "51", "PE", "USD"], ["Philippines", "63", "PH", "USD"], ["Poland", "48", "PL", "EUR"],
  ["Portugal", "351", "PT", "EUR"],
  ["Puerto Rico (787)", "1-787", "PR", "USD"], ["Puerto Rico (939)", "1-939", "PR", "USD"],
  ["Qatar", "974", "QA", "USD"],
  ["Romania", "40", "RO", "EUR"], ["Russia", "7", "RU", "USD"], ["Rwanda", "250", "RW", "USD"],
  ["Saint Kitts and Nevis", "1-869", "KN", "USD"], ["Saint Lucia", "1-758", "LC", "USD"],
  ["Saint Vincent and the Grenadines", "1-784", "VC", "USD"], ["Samoa", "685", "WS", "USD"],
  ["San Marino", "378", "SM", "EUR"], ["São Tomé and Príncipe", "239", "ST", "USD"],
  ["Saudi Arabia", "966", "SA", "USD"], ["Senegal", "221", "SN", "USD"], ["Serbia", "381", "RS", "EUR"],
  ["Seychelles", "248", "SC", "USD"], ["Sierra Leone", "232", "SL", "USD"], ["Singapore", "65", "SG", "USD"],
  ["Slovakia", "421", "SK", "EUR"], ["Slovenia", "386", "SI", "EUR"], ["Solomon Islands", "677", "SB", "USD"],
  ["Somalia", "252", "SO", "USD"], ["South Africa", "27", "ZA", "ZAR"], ["South Korea", "82", "KR", "USD"],
  ["South Sudan", "211", "SS", "USD"], ["Spain", "34", "ES", "EUR"], ["Sri Lanka", "94", "LK", "USD"],
  ["Sudan", "249", "SD", "USD"], ["Suriname", "597", "SR", "USD"], ["Sweden", "46", "SE", "EUR"],
  ["Switzerland", "41", "CH", "EUR"], ["Syria", "963", "SY", "USD"],
  ["Taiwan", "886", "TW", "USD"], ["Tajikistan", "992", "TJ", "USD"], ["Tanzania", "255", "TZ", "USD"],
  ["Thailand", "66", "TH", "USD"], ["Timor-Leste", "670", "TL", "USD"], ["Togo", "228", "TG", "USD"],
  ["Tonga", "676", "TO", "USD"], ["Trinidad and Tobago", "1-868", "TT", "USD"], ["Tunisia", "216", "TN", "USD"],
  ["Turkey", "90", "TR", "USD"], ["Turkmenistan", "993", "TM", "USD"], ["Tuvalu", "688", "TV", "AUD"],
  ["Uganda", "256", "UG", "USD"], ["Ukraine", "380", "UA", "USD"], ["United Arab Emirates", "971", "AE", "AED"],
  ["United Kingdom", "44", "GB", "GBP"], ["United States", "1", "US", "USD"], ["Uruguay", "598", "UY", "USD"],
  ["Uzbekistan", "998", "UZ", "USD"],
  ["Vanuatu", "678", "VU", "USD"], ["Vatican City", "39", "VA", "EUR"], ["Venezuela", "58", "VE", "USD"],
  ["Vietnam", "84", "VN", "USD"],
  ["Yemen", "967", "YE", "USD"],
  ["Zambia", "260", "ZM", "ZMW"], ["Zimbabwe", "263", "ZW", "USD"]
];

export function filterCountries(query = "") {
  const term = String(query ?? "").trim().toLowerCase();
  if (!term) return countries;
  return countries.filter(([name, code, iso]) =>
    name.toLowerCase().includes(term) ||
    `+${code}`.includes(term) ||
    code.includes(term) ||
    iso.toLowerCase().includes(term)
  );
}

export function countryCodeOptions(selectedCode = "+263", query = "") {
  const cleanSelected = String(selectedCode ?? "").trim();
  return filterCountries(query)
    .map(([name, code]) => {
      const value = `+${code}`;
      return `<option value="${escapeHtml(value)}" ${cleanSelected === value ? "selected" : ""}>${escapeHtml(name)} (${escapeHtml(value)})</option>`;
    })
    .join("");
}

export function countryNameOptions(selectedCountry = "", includeAny = true) {
  const seen = new Set();
  const names = [];
  for (const [rawName] of countries) {
    const clean = rawName.replace(/\s*\(\d+\)$/, "");
    if (!seen.has(clean)) {
      seen.add(clean);
      names.push(clean);
    }
  }
  return `${includeAny ? `<option value="" ${selectedCountry ? "" : "selected"}>Any country</option>` : ""}${names.map(name => `<option value="${escapeHtml(name)}" ${selectedCountry === name ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}`;
}

export function currencyOptions(selected = "USD") {
  return CURRENCIES
    .map(c => `<option value="${c.code}" ${selected === c.code ? "selected" : ""}>${c.code} (${c.symbol}) — ${escapeHtml(c.name)}</option>`)
    .join("");
}

export function getDefaultCurrencyForCode(code = "+263") {
  const cleaned = String(code ?? "").replace(/^\+/, "").trim();
  const match = countries.find(([, c]) => c === cleaned);
  return match ? match[3] : "USD";
}
