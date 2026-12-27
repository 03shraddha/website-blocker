// Single source of truth for every setting. Loaded by the popup and the content script.
// `group` and `parent` only drive the popup layout. Each key becomes an `ft-<key>` attribute
// on <html> while it is on, and content.css reads those attributes.
var FT_SETTINGS = [
  // Home and navigation
  { key: "shorts", label: "Hide Shorts", hint: "Shelves, tabs, search results, sidebar link", group: "Shorts", def: true },
  { key: "shorts_page", label: "Open Shorts as normal videos", hint: "Plays /shorts/ links in the regular player. Off sends them Home", group: "Shorts", def: true, parent: "shorts" },
  { key: "feed", label: "Hide home feed", group: "Home and menus", def: true },
  { key: "redirect_home", label: "Open Subscriptions instead of Home", group: "Home and menus", def: false, parent: "feed" },
  { key: "subs", label: "Hide Subscriptions", group: "Home and menus", def: false },
  { key: "trending", label: "Hide Explore and Trending", group: "Home and menus", def: false },
  { key: "you", label: "Hide the You and History section", group: "Home and menus", def: false },
  { key: "moreyt", label: "Hide More from YouTube", group: "Home and menus", def: true },
  { key: "header", label: "Hide top header", group: "Home and menus", def: false },
  { key: "notifs", label: "Hide notification bell and count", group: "Home and menus", def: true, parent: "header" },
  { key: "search", label: "Hide extra shelves in search", hint: "People also watched, For you, and similar", group: "Home and menus", def: true },
  // Watch page
  { key: "sidebar", label: "Hide video sidebar", group: "Watch page", def: true },
  { key: "recommended", label: "Hide recommended videos", group: "Watch page", def: true, parent: "sidebar" },
  { key: "chat", label: "Hide live chat", group: "Watch page", def: true, parent: "sidebar" },
  { key: "playlists", label: "Hide playlist panel", group: "Watch page", def: true, parent: "sidebar" },
  { key: "donate", label: "Hide fundraiser", group: "Watch page", def: true, parent: "sidebar" },
  { key: "endscreen", label: "Hide end screen feed", group: "Watch page", def: true },
  { key: "cards", label: "Hide end screen cards", group: "Watch page", def: true },
  { key: "comments", label: "Hide comments", group: "Watch page", def: false },
  { key: "prof", label: "Hide comment profile photos", group: "Watch page", def: false, parent: "comments" },
  { key: "mix", label: "Hide Mixes", group: "Watch page", def: false },
  { key: "merch", label: "Hide merch, tickets, offers", group: "Watch page", def: true },
  { key: "meta", label: "Hide video info", group: "Watch page", def: false },
  { key: "bar", label: "Hide buttons bar", group: "Watch page", def: false, parent: "meta" },
  { key: "channel", label: "Hide channel row", group: "Watch page", def: false, parent: "meta" },
  { key: "desc", label: "Hide description", group: "Watch page", def: false, parent: "meta" },
  { key: "autoplay", label: "Turn off autoplay", group: "Watch page", def: true },
  { key: "annotations", label: "Hide annotations", group: "Watch page", def: true },
  // Extras
  { key: "thumbs", label: "Blur thumbnails until hover", hint: "Take the pull out of the click bait", group: "Extras", def: false },
  { key: "stats", label: "Hide view and like counts", group: "Extras", def: false },
  { key: "premium", label: "Hide Premium and upgrade prompts", group: "Extras", def: true },
  { key: "previews", label: "Turn off hover video previews", group: "Extras", def: false }
];

var FT_DEFAULTS = (function () {
  var d = { yt_on: true };
  FT_SETTINGS.forEach(function (s) { d[s.key] = s.def; });
  return d;
})();

var FT_KEYS = FT_SETTINGS.map(function (s) { return s.key; });

if (typeof module !== "undefined") module.exports = { FT_SETTINGS: FT_SETTINGS, FT_DEFAULTS: FT_DEFAULTS, FT_KEYS: FT_KEYS };
