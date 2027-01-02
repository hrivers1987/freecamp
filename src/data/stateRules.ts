export interface StateSource {
  name: string;
  url: string;
}

export type StateFreeTone = 'good' | 'limited' | 'none';

export interface StateRule {
  code: string;
  name: string;
  freeCamping: string;
  /** Dot color for free camping: allowed, limited, or not allowed. */
  tone: StateFreeTone;
  freeCampingDetail: string;
  permits: string;
  permitsDetail: string;
  stayLimit: string;
  stayLimitDetail: string;
  sourceName: string;
  sourceUrl: string;
  moreSources?: StateSource[];
  note: string;
}

/** Date the official state pages were last checked by hand. */
export const STATE_RULES_CHECKED = 'January 2027';

/**
 * Rules for camping on state-managed land only (state parks, forests,
 * wildlife areas, and trust lands). Federal land has separate rules.
 * Every entry links to an official state agency source.
 */
export const STATE_RULES: StateRule[] = [
  {
    code: 'AL',
    name: 'Alabama',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State parks allow camping only in designated campgrounds (RV, modern, or primitive) with fees. Pitching a tent outside a designated area is not allowed.',
    permits: 'Reservation or registration required',
    permitsDetail:
      'State park campsites are reserved and paid for through Alabama State Parks. All guests register at the park, and only designated campgrounds and sites may be used.',
    stayLimit: '14 days',
    stayLimitDetail:
      'State park campsites are limited to 14 consecutive nights from April 1 to October 31 unless the State Parks Director grants written permission. A camp left unattended for more than 24 hours without permission is a violation.',
    sourceName: 'Alabama State Parks rules (Chapter 220-5)',
    sourceUrl: 'https://www.alapark.com/sites/default/files/2024-05/220-5%20park%20rules.pdf',
    note: 'Rules cover state parks only. State forests have separate rules. Federal land, such as Bankhead National Forest, has separate Forest Service rules.',
  },
  {
    code: 'AK',
    name: 'Alaska',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Backcountry camping is allowed in Alaska State Parks in designated areas or at least 1/2 mile from facilities. General state land allows temporary camping for personal use. Campground camping requires fees.',
    permits: 'Generally no permit',
    permitsDetail:
      'A backcountry camping permit is generally not required in state parks, except in some Wood-Tikchik State Park areas (Nishlik, Slate, Upnuk, Chikuminuk Lakes, and the Tikchik River float). Special use permits cover events, groups of 20 or more, and structures.',
    stayLimit: 'Varies by site',
    stayLimitDetail:
      'State park campground limits range from 4 to 15 nights. On general state land, camping is allowed up to 14 days at one site without a permit.',
    sourceName: 'Alaska Division of Parks and Outdoor Recreation',
    sourceUrl: 'https://dnr.alaska.gov/parks/faq.htm',
    moreSources: [
      {
        name: 'DNR Division of Mining, Land and Water: generally allowed uses',
        url: 'https://dnr.alaska.gov/mlw/cdn/pdf/factsheets/generally-allowed-uses.pdf',
      },
    ],
    note: 'The 14-day general state land rule (11 AAC 96.020) applies to general state land, not state parks or special-use lands.',
  },
  {
    code: 'AZ',
    name: 'Arizona',
    freeCamping: 'Allowed with paid permit on state trust land',
    tone: 'limited',
    freeCampingDetail:
      'Arizona State Trust land is not public land. Overnight camping requires a paid Recreational Permit and is limited to open or designated trust land. State parks allow camping only in designated units with fees; wildlife areas allow camping in designated areas.',
    permits: 'Recreational Permit required for trust land',
    permitsDetail:
      'An annual Individual ($15) or Family ($20) Recreational Permit allows unlimited day use and up to 14 cumulative camping nights per calendar year on trust land. Group events need a Group Permit. State parks charge camping fees and take reservations.',
    stayLimit: '14 nights per calendar year (trust land)',
    stayLimitDetail:
      'State trust land camping is capped at 14 cumulative nights per calendar year under the Recreational Permit. State parks allow 15 days in 30 (or 29 days in 45 during posted long-term periods); wildlife areas allow 14 days in 30.',
    sourceName: 'Arizona State Land Department',
    sourceUrl: 'https://land.az.gov/faqs',
    moreSources: [
      { name: 'Arizona State Parks: agency rules and regulations', url: 'https://azstateparks.com/agency-rules-regulations' },
      { name: 'Arizona Administrative Code Title 12, Chapter 4', url: 'https://apps.azsos.gov/public_services/Title_12/12-04.pdf' },
    ],
    note: 'State parks rule R12-8-111; wildlife area camping is regulated under R12-4-802 (replacing repealed R12-4-111). Federal BLM and Forest Service rules are separate.',
  },
  {
    code: 'AR',
    name: 'Arkansas',
    freeCamping: 'Limited to designated areas',
    tone: 'limited',
    freeCampingDetail:
      'On Game and Fish Commission lands, camping is allowed only in designated camping areas. Hot Springs State Forest and Poison Springs Wildlife Management Area have primitive campsites by Forestry Division permit.',
    permits: 'Permit or hunting/fishing license required',
    permitsDetail:
      'The Game and Fish Commission requires a valid camping permit or hunting/fishing license for each camper 16 and older, displayed at the campsite. State parks require registration and a camping fee; camping in Hot Springs State Forest and Poison Springs WMA requires a Forestry Division permit.',
    stayLimit: '14 consecutive days',
    stayLimitDetail:
      'Game and Fish Commission areas allow 14 consecutive days and 30 days per calendar year per camper. A camp cannot be left unattended for more than 48 hours. State parks and state forests have separate limits.',
    sourceName: 'Arkansas Game and Fish Commission',
    sourceUrl: 'https://apps.agfc.com/regulations/19.04',
    note: 'AGFC camping rule 19.04. State parks and state forests are managed separately. Ozark-St. Francis National Forests have separate federal rules.',
  },
  {
    code: 'CA',
    name: 'California',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State park rules require camping in designated areas. A few parks allow backpacking dispersed camping with a permit, such as Henry W. Coe. State park camping is fee-based, not free.',
    permits: 'Fees and reservations; backcountry permits where offered',
    permitsDetail:
      'Most state park camping requires a paid reservation. Parks with backcountry or wilderness camping, such as Henry W. Coe, require a separate camping or backpacking permit. Group camps have their own reservation rules.',
    stayLimit: '30 nights per calendar year',
    stayLimitDetail:
      'Most state parks allow campers to stay in the same park up to 30 nights per calendar year, with park-specific consecutive-night caps and a 48-hour vacate rule under 14 CCR 4455. Group sites are limited to 7 nights.',
    sourceName: 'California State Parks',
    sourceUrl: 'https://www.parks.ca.gov/?page_id=1029',
    moreSources: [
      { name: 'Henry W. Coe State Park', url: 'https://www.parks.ca.gov/?page_id=25829' },
      { name: 'California State Parks: group camping', url: 'https://www.parks.ca.gov/?page_id=22230' },
    ],
    note: 'There is no statewide free dispersed camping program on state park land. Federal BLM and Forest Service rules are separate.',
  },
  {
    code: 'CO',
    name: 'Colorado',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State parks allow camping only in designated campgrounds. State wildlife areas allow camping only where specifically authorized or posted. State trust lands are closed to public entry and camping unless leased for recreation or covered by written permission.',
    permits: 'Park fees, SWA pass, or written trust-land authorization',
    permitsDetail:
      'State park camping requires a reservation and camping fee plus park entrance. State wildlife areas require a hunting/fishing license or a State Wildlife Area pass for people 16 and older. State Land Board trust land requires prior written authorization.',
    stayLimit: '14 days',
    stayLimitDetail:
      'State parks allow 14 days per park in any 28-day period. State wildlife areas allow 14 days in any 45-day period (some areas allow 5 days).',
    sourceName: 'Colorado Parks and Wildlife',
    sourceUrl: 'https://cpw.state.co.us/camping',
    moreSources: [
      { name: 'Colorado State Land Board: public access', url: 'https://slb.colorado.gov/public-access' },
      { name: 'State Wildlife Area rule (2 CCR 406-9)', url: 'https://www.sos.state.co.us/CCR/GenerateRulePdf.do?fileName=2%20CCR%20406-9&ruleVersionId=12660' },
    ],
    note: 'State park rule 2 CCR 405-1; wildlife area rule 2 CCR 406-9; trust-land access rules at slb.colorado.gov/public-access. Federal land is separate.',
  },
  {
    code: 'CT',
    name: 'Connecticut',
    freeCamping: 'Not allowed on state land',
    tone: 'none',
    freeCampingDetail:
      'Dispersed camping is not allowed in Connecticut State Parks and Forests. Campers must use designated campgrounds only.',
    permits: 'Camping permit required',
    permitsDetail:
      'A camping permit is always required to use state park or forest campsites, and campsites are reserved through the state reservation system.',
    stayLimit: '14 days',
    stayLimitDetail:
      'The maximum stay is 14 consecutive days at inland state park campgrounds and 21 consecutive days at shoreline parks (Hammonasset Beach and Rocky Neck). Campers must then leave for 5 nights before returning; river-access campsites are limited to 1 night.',
    sourceName: 'Connecticut Department of Energy and Environmental Protection',
    sourceUrl: 'https://ctparks.com/camping',
    note: 'State park camping is fee-based. Regulations are at R.C.S.A. 23-4-3.'
  },
  {
    code: 'DE',
    name: 'Delaware',
    freeCamping: 'Not allowed',
    tone: 'none',
    freeCampingDetail:
      'Camping is allowed only at designated, reserved sites: primitive tent sites in Blackbird and Redden State Forests and campgrounds in Delaware State Parks. There is no dispersed or roadside camping on state land.',
    permits: 'Reservation required',
    permitsDetail:
      'State forest campsites require an advance online reservation ($25 per night; the reservation confirmation is the camping permit). State parks require reservations. State forests have no walk-up reservations.',
    stayLimit: 'Varies by site',
    stayLimitDetail:
      'State forest campsites have a 3-night maximum stay. State park campgrounds allow up to 14 nights within any 21-day period per park.',
    sourceName: 'Delaware Forest Service',
    sourceUrl: 'https://agriculture.delaware.gov/forest-service/camping/',
    moreSources: [{ name: 'Delaware State Parks: overnight accommodations', url: 'https://www.destateparks.com/overnight-accommodations/' }],
    note: 'State forest camping is tent-only at designated sites. Delaware State Parks campgrounds have their own reservation rules.',
  },
  {
    code: 'FL',
    name: 'Florida',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Many Fish and Wildlife Conservation Commission wildlife management areas allow primitive camping, sometimes throughout the area and sometimes only at designated campgrounds, with season and site rules. State parks and state forests require camping in designated sites, generally with fees or permits.',
    permits: 'Varies by site',
    permitsDetail:
      'FWC camping is often by no-cost permit or reservation at designated campgrounds, and some areas also require a management area or daily use permit. Primitive campsites in some state forests require a State Forest Use Permit; state parks require reservations.',
    stayLimit: 'Varies by site',
    stayLimitDetail:
      'Many FWC wildlife management areas limit camping to 14 consecutive days; some campgrounds have shorter limits, such as 7 nights.',
    sourceName: 'Florida Fish and Wildlife Conservation Commission',
    sourceUrl: 'https://myfwc.com/recreation/camping/',
    moreSources: [
      { name: 'Florida Forest Service: passes and reservations', url: 'https://www.fdacs.gov/Forest-Wildfire/Our-Forests/State-Forests/State-Forest-Recreation/Passes-and-Reservations' },
      { name: 'Florida State Parks: camping', url: 'https://www.floridastateparks.org/camping' },
    ],
    note: 'State forests are managed by the Florida Forest Service and state parks by the Department of Environmental Protection. Federal land has separate rules.',
  },
  {
    code: 'GA',
    name: 'Georgia',
    freeCamping: 'Limited on state forests',
    tone: 'limited',
    freeCampingDetail:
      'Primitive camping is allowed on some Georgia Forestry Commission state forests, such as Paulding Forest, and is not limited to designated sites there. Dawson Forest allows primitive camping only during fall big-game hunt dates. State parks and wildlife management areas have their own designated-camping rules.',
    permits: 'Varies by site',
    permitsDetail:
      'Check the specific state forest page for permit or registration rules before you camp. State parks and wildlife management areas are managed by other state agencies with separate camping rules.',
    stayLimit: '7 consecutive days (some state forests)',
    stayLimitDetail:
      'Paulding Forest allows primitive camping for up to 7 consecutive days. Dawson Forest allows primitive camping only during fall big-game hunt dates, with season dates set in the hunting regulations. Other state forests have their own rules.',
    sourceName: 'Georgia Forestry Commission',
    sourceUrl: 'https://gatrees.org/forest-management-conservation/state-managed-forests',
    note: 'Rules cover Georgia Forestry Commission state forests only. State parks and wildlife management areas are managed by other state agencies; Chattahoochee-Oconee National Forest has separate federal rules.',
  },
  {
    code: 'HI',
    name: 'Hawaii',
    freeCamping: 'Not allowed on state land',
    tone: 'none',
    freeCampingDetail:
      'Camping in state parks and forest reserves is allowed only at designated campsites, and all permits require a fee. The Department of Land and Natural Resources says there is no free camping in Hawaii State Parks or Forest Reserves.',
    permits: 'Paid permit required',
    permitsDetail:
      'A camping permit must be bought in advance, online or at a District Office, and a printed copy must be carried. Forest reserve camping requires prior written authorization and is limited to designated sites.',
    stayLimit: '5 nights',
    stayLimitDetail:
      'State parks allow a maximum of 5 consecutive nights at one park, followed by a 30-day wait before staying at the same park again. Forest reserve rules cap stays at 7 days at one site with a 30-day wait.',
    sourceName: 'Hawaii Department of Land and Natural Resources',
    sourceUrl: 'https://outdoor.hawaii.gov/camping/',
    moreSources: [
      { name: 'Hawaii State Parks camping reservations', url: 'https://camping.ehawaii.gov/camping/welcome.html' },
      { name: 'DLNR State Parks: camping permits and fees', url: 'https://dlnr.hawaii.gov/dsp/camping-lodging/permits-fees/' },
      { name: 'HAR Chapter 13-104 (forest reserves)', url: 'https://dlnr.hawaii.gov/dofaw/files/2013/09/HARChapter13-104.pdf' },
    ],
    note: 'State park camping permits are booked through the online reservation system. State parks and forest reserves have separate permit systems under the Department of Land and Natural Resources.',
  },
  {
    code: 'ID',
    name: 'Idaho',
    freeCamping: 'Allowed on state endowment lands',
    tone: 'good',
    freeCampingDetail:
      'The Department of Lands allows free, primitive dispersed camping on state endowment lands. Designated dispersed sites are free and first-come, first-served. Idaho State Parks allow camping only in designated campsites with fees.',
    permits: 'None for stays up to 14 days',
    permitsDetail:
      'No fee or permit is needed for dispersed camping on endowment lands up to 14 days in any 28 consecutive days. To stay longer, move camp and all gear outside a 5-mile radius of the prior site; there is no extension by contacting an office. State Parks require paid campsite registration or a reservation.',
    stayLimit: '14 days per 28 days',
    stayLimitDetail:
      'State endowment lands allow 14 days in any 28 consecutive days, then the camp must move more than 5 miles. State Parks allow 14 nights per 30 days (the state park rule lists 15 nights per 30 days, while Idaho State Parks posts 14 days). Fish and Game wildlife management areas allow 10 days per 30.',
    sourceName: 'Idaho Department of Lands',
    sourceUrl:
      'https://www.idl.idaho.gov/wp-content/uploads/2026/03/Recreational-Use-of-State-Endowment-Lands-Policy.pdf',
    moreSources: [
      { name: 'Idaho State Parks: discounts and policies', url: 'https://parksandrecreation.idaho.gov/discounts-policies-info/' },
      { name: 'Idaho Fish and Game rules (IDAPA 13.01.03)', url: 'https://files.dfm.idaho.gov/dfm-admin-website/rules/current/13/130103.pdf' },
    ],
    note: 'State park rules are in IDAPA 26.01.20. Federal BLM and Forest Service rules are separate.',
  },
  {
    code: 'IL',
    name: 'Illinois',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'Camping is allowed only in designated camping areas. Primitive or backpack camping exists at some sites, but there is no open dispersed camping.',
    permits: 'Camping authorization or permit required',
    permitsDetail:
      'Campers must get a camping authorization slip from site staff. Groups seeking primitive camping must get a Primitive Camping application approved by the site superintendent. Reservations use the ExploreMoreIL system.',
    stayLimit: '14 nights per 30 days',
    stayLimitDetail:
      'Starting January 1, 2027, the Department of Natural Resources enforces a 14-night maximum in any 30-day period year-round, unless the site is a designated long-term campsite (30 nights in 45 days).',
    sourceName: 'Illinois Department of Natural Resources',
    sourceUrl: 'https://dnr.illinois.gov/parks/camp/reservation-information.html',
    moreSources: [
      { name: 'IDNR camping changes FAQ (effective January 1, 2027)', url: 'https://dnr.illinois.gov/content/dam/soi/en/web/dnr/parks/2027-camping-changes/faqcampingratechanges8-30-26.pdf' },
      { name: '17 Ill. Adm. Code 110.60 (camping rules)', url: 'https://www.ilga.gov/commission/jcar/admincode/017/017001100A00600R.html' },
    ],
    note: 'Camping rules are in 17 Ill. Adm. Code 110 and 130. A new camping fee schedule also starts January 1, 2027.',
  },
  {
    code: 'IN',
    name: 'Indiana',
    freeCamping: 'Allowed on some state lands',
    tone: 'limited',
    freeCampingDetail:
      'Dispersed or primitive backpack camping is allowed only along designated trails, such as the Knobstone, Tecumseh, and Adventure trails, in certain state forests and backcountry areas. State parks are designated campgrounds.',
    permits: 'No fee; registration may be required',
    permitsDetail:
      'There is no fee for dispersed camping. Some state forests require registration at the forest office or a kiosk sign-in sheet.',
    stayLimit: 'Varies (72 hours or 14 days)',
    stayLimitDetail:
      'DNR’s recreation page says dispersed camping is limited to 14 consecutive days, while the State Forest Procedure Manual says 72 hours, followed by at least 48 hours away. Follow the posted rule at the property and confirm with the forest office. State park campground rules are separate.',
    sourceName: 'Indiana Department of Natural Resources, Forestry',
    sourceUrl: 'https://www.in.gov/dnr/forestry/properties/recreation/',
    moreSources: [
      { name: 'Indiana State Forest Procedure Manual', url: 'https://www.in.gov/dnr/forestry/files/fo-procedures_manual.pdf' },
    ],
    note: 'The DNR website and the State Forest Procedure Manual differ on the dispersed stay limit; check with the property. Hoosier National Forest is federal and has separate rules.',
  },
  {
    code: 'IA',
    name: 'Iowa',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive camping is allowed on Iowa game management areas (wildlife management areas) unless posted otherwise. State parks, recreation areas, and forests allow camping only in designated campgrounds.',
    permits: 'No permit on WMAs; state parks require registration and fees',
    permitsDetail:
      'Game management area primitive camping needs no fee or permit. State park, recreation area, and forest campgrounds require registration (reservation or walk-in) and camping fees.',
    stayLimit: '14 consecutive days',
    stayLimitDetail:
      'State parks, recreation areas, and state forest campgrounds allow 14 consecutive nights, then the camper must leave for 3 nights. Lake Manawa and Walnut Woods allow 14 nights per 30 days. Game management areas allow 14 consecutive days unless posted.',
    sourceName: 'Iowa Department of Natural Resources',
    sourceUrl: 'https://www.legis.iowa.gov/docs/iac/rule/05-14-2025.571.51.11.pdf',
    moreSources: [
      { name: 'Iowa Administrative Code chapter 571-61 (state parks)', url: 'https://www.legis.iowa.gov/docs/iac/chapter/10-28-2026.571.61.pdf' },
    ],
    note: 'Game management area rule IAC 571-51.11; state park rule IAC 571-61.3.',
  },
  {
    code: 'KS',
    name: 'Kansas',
    freeCamping: 'Allowed on some state lands',
    tone: 'limited',
    freeCampingDetail:
      'Primitive camping is free at state fishing lakes and wildlife areas that allow it, in designated areas only and first-come, first-served. Not all fishing lakes or wildlife areas allow camping. State parks allow camping only in designated campgrounds.',
    permits: 'No permit for fishing lakes or WMAs; state parks need vehicle and camping permits',
    permitsDetail:
      'There is no camping cost or reservation at state fishing lakes and wildlife areas that allow camping. State parks require a State Park Vehicle Permit and a Camping Permit, and sites can be reserved.',
    stayLimit: '7 consecutive days (fishing lakes and WMAs)',
    stayLimitDetail:
      'State fishing lakes and wildlife areas allow 7 consecutive days. One 7-day extension may be granted by written permit from the department; after that, campers must leave for at least 5 days. State parks allow 14 consecutive days per campground, with a one-time 14-day extension and a 5-day absence before returning.',
    sourceName: 'Kansas Department of Wildlife and Parks',
    sourceUrl:
      'https://www.ksoutdoors.gov/outdoor-activities/kansas-state-parks/make-a-campsite-or-cabin-reservation',
    note: 'Camping is not allowed at any walk-in hunting area. Rule references are in K.A.R. 115-8-9. Some state park fees changed November 1, 2026.',
  },
  {
    code: 'KY',
    name: 'Kentucky',
    freeCamping: 'No statewide rule; varies by site or agency',
    tone: 'limited',
    freeCampingDetail:
      'State park camping is restricted to designated campgrounds. Some state forests and wildlife management areas allow primitive camping and others do not; check with the managing agency before you go.',
    permits: 'Varies by site or agency',
    permitsDetail:
      'State parks assign campsites at the gate with a camping permit. State forest and wildlife management area camping rules depend on the property and agency.',
    stayLimit: '14 days',
    stayLimitDetail:
      'State park campgrounds have a 14-day maximum stay, and the manager may waive it. State parks do not allow overnight backcountry camping on park trails. Other state lands vary.',
    sourceName: 'Kentucky State Parks',
    sourceUrl: 'https://parks.ky.gov/info/things-to-know/campground-regulations',
    note: 'Rule 304 KAR 1.040 covers state parks only. Daniel Boone National Forest and Land Between the Lakes are federal; Land Between the Lakes requires a backcountry permit.',
  },
  {
    code: 'LA',
    name: 'Louisiana',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State park camping is allowed only in designated campgrounds and is paid. Wildlife management areas and refuges allow camping only in department-operated campgrounds or designated areas. Backcountry camping in state parks needs a permit.',
    permits: 'Permit required',
    permitsDetail:
      'The Department of Wildlife and Fisheries requires a free Self-Clearing Permit for all WMA activities, plus a WMA Access Permit ($20 annual or $5 for 5 days; ages 17 and under exempt). Camping in WMA campgrounds needs a WMA Camping Permit ($7 per night per party of up to 5 adults). State park backcountry camping requires a written permit.',
    stayLimit: '15 consecutive days',
    stayLimitDetail:
      'Louisiana State Parks limit overnight stays to 15 consecutive days, then the site must be vacated for 7 days. Wildlife management area camping terms vary by site.',
    sourceName: 'Louisiana Department of Wildlife and Fisheries',
    sourceUrl: 'https://www.wlf.louisiana.gov/page/wmarefugeconservation-area-licenses-and-permits',
    moreSources: [
      { name: 'Louisiana State Parks: fees and facilities', url: 'https://www.lastateparks.com/fees-and-facilities' },
    ],
    note: 'State park stay rules are in LAC 25:IX.331; backcountry permits are issued by the park. Kisatchie National Forest is federal and has separate rules.',
  },
  {
    code: 'ME',
    name: 'Maine',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Backcountry camping is allowed on Bureau of Parks and Lands public reserved lands, with remote sites mostly first-come, first-served and reached by boat or on foot. State park campgrounds are designated and require registration.',
    permits: 'No permit for backcountry; register at park campgrounds',
    permitsDetail:
      'Backcountry sites generally need no reservation or permit. Campers at state park campgrounds must register in person on arrival; reservations are made through the state system.',
    stayLimit: '14 days per 45-day period',
    stayLimitDetail:
      'On public reserved lands, no person may camp more than 14 days in any 45-day period without prior written permission from the Bureau. State park campgrounds cap stays at 14 cumulative nights from the last Saturday in June through the third Saturday in August.',
    sourceName: 'Maine Bureau of Parks and Lands',
    sourceUrl: 'https://www.maine.gov/dacf/parks/about/lands_rules.shtml',
    moreSources: [
      { name: 'Maine State Parks: park rules', url: 'https://www.maine.gov/dacf/parks/park_passes_fees_rules/park_rules.shtml' },
      { name: 'Maine Public Reserved Lands: backcountry camping', url: 'https://www.maine.gov/dacf/parks/camping/backcountry_camping.shtml' },
    ],
    note: 'Backcountry camping details are on the bureau’s backcountry camping page.',
  },
  {
    code: 'MD',
    name: 'Maryland',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State forest camping requires a permit and is limited to designated primitive or backpack sites, with fees (for example, $10 per night at Potomac-Garrett, Savage River, and Green Ridge). State park camping is in designated campgrounds with fees and reservations.',
    permits: 'Permit required',
    permitsDetail:
      'State forest camping requires a permit issued by a forest officer, with self-registration kiosks or a backcountry/backpack permit at forests such as Savage River, Green Ridge, and Potomac-Garrett. State park campsites require a reservation.',
    stayLimit: '14 days',
    stayLimitDetail:
      'The maximum consecutive stay is 14 days per state forest site. State park campers are limited to 14 cumulative nights in any 21-day period.',
    sourceName: 'Maryland Department of Natural Resources',
    sourceUrl: 'https://dnr.maryland.gov/publiclands/pages/campinginfo.aspx',
    moreSources: [
      { name: 'Potomac-Garrett State Forest: recreation and trails', url: 'https://dnr.maryland.gov/forests/Pages/publiclands/PotomacGarrett/recreation-trails.aspx' },
      { name: 'Savage River State Forest: recreation and trails', url: 'https://dnr.maryland.gov/forests/Pages/publiclands/SavageRiver/recreation-trails.aspx' },
      { name: 'Green Ridge State Forest: recreation and trails', url: 'https://dnr.maryland.gov/forests/Pages/publiclands/Greenridge/recreation-trails.aspx' },
    ],
    note: 'Backcountry camping in state forests is allowed with a permit but is not free. There is no free dispersed camping on DNR land.',
  },
  {
    code: 'MA',
    name: 'Massachusetts',
    freeCamping: 'Not allowed on state land',
    tone: 'none',
    freeCampingDetail:
      'Camping on Department of Conservation and Recreation property is allowed only in a designated campsite, camping structure, or camping area. Dispersed camping is not allowed, though designated hike-in backcountry campsites and shelters exist.',
    permits: 'Reservation required',
    permitsDetail:
      'Campsites must be reserved through the DCR camping reservation system. Walk-in camping without a reservation is not permitted.',
    stayLimit: '14 days',
    stayLimitDetail:
      'Campers and equipment are limited to 14 cumulative days per campground between Memorial Day and Labor Day, unless DCR approves an extension.',
    sourceName: 'Massachusetts Department of Conservation and Recreation',
    sourceUrl: 'https://www.mass.gov/info-details/learn-about-campground-regulations',
    moreSources: [
      { name: '302 CMR 12.00: Parks and Recreation rules', url: 'https://www.mass.gov/doc/302-cmr-1200-parks-and-recreation-rules/download' },
    ],
    note: 'Backcountry sites are designated only. Groups of more than 10 are not allowed at backcountry sites or shelters. See 302 CMR 12.00.',
  },
  {
    code: 'MI',
    name: 'Michigan',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Dispersed backpack or car camping is allowed on state forest land more than 1 mile from a state forest campground. It is not allowed in state parks, recreation areas, forest campgrounds, or game areas.',
    permits: 'No permit; registration card required',
    permitsDetail:
      'There is no fee or permit. A backpacking registration card must be posted at the campsite; the card is available from the Department of Natural Resources.',
    stayLimit: '15 consecutive nights (21 days Oct 1–May 1)',
    stayLimitDetail:
      'State forest dispersal is capped at 15 consecutive nights from May 1 through September 30 and 21 days from October 1 through May 1. A new camp must be at least 1 mile away.',
    sourceName: 'Michigan Department of Natural Resources',
    sourceUrl: 'https://www.michigan.gov/dnr/things-to-do/camping-and-lodging/backpack',
    moreSources: [
      { name: 'Michigan Admin. Code R 299.921–299.933', url: 'https://ars.apps.lara.state.mi.us/AdminCode/DownloadAdminCodeFile?FileName=R+299.921+to+R+299.933.pdf' },
    ],
    note: 'State forest rules are in Mich. Admin. Code R 299.922. National forests have separate federal rules.',
  },
  {
    code: 'MN',
    name: 'Minnesota',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Dispersed camping is free and allowed in state forests unless posted, at least one mile from designated campgrounds. Wildlife management areas prohibit camping except in designated overnight-use areas or with a wildlife manager permit.',
    permits: 'No permit for state forest dispersed camping',
    permitsDetail:
      'State forest dispersed camping is free and first-come, first-served with no permit. Wildlife management area camping needs a permit unless in a designated overnight-use area.',
    stayLimit: '14 days',
    stayLimitDetail:
      'Dispersed camping is limited to 14 days at one location between the first Saturday in May and second Sunday in September, and 21 days the rest of the year. Campers must move at least 15 miles after the limit.',
    sourceName: 'Minnesota Department of Natural Resources',
    sourceUrl: 'https://www.dnr.state.mn.us/state-forests/dispersed-camping.html',
    moreSources: [
      { name: 'Minnesota DNR: WMA rules', url: 'https://www.dnr.state.mn.us/wmas/wma-rules.html' },
    ],
    note: 'State forest rule Minn. R. 6100.1350. State parks have separate rules, and federal land is separate.',
  },
  {
    code: 'MS',
    name: 'Mississippi',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State park camping is confined to designated campgrounds or designated overflow areas. Primitive camping is offered at some state parks, but there is no open dispersed camping.',
    permits: 'Reservation recommended; registration required',
    permitsDetail:
      'Mississippi State Parks recommend reservations but do not require them; fees are paid in advance. Check-in is at 3 p.m. and check-out at 11 a.m. Campsites hold a maximum of 8 people, including visitors, and camping is not allowed in cabin, day-use, or group camp areas.',
    stayLimit: '14 days',
    stayLimitDetail:
      'The maximum stay on a state park campsite is 14 days. Some parks offer monthly camping rates.',
    sourceName: 'Mississippi Department of Wildlife, Fisheries, and Parks',
    sourceUrl: 'https://www.mdwfp.com/parks-destinations/mississippi-state-park-rules-regulations',
    note: 'These rules cover Mississippi State Parks only. State forests have separate rules, and national forests such as DeSoto, Bienville, and Homochitto are federal and have separate rules.',
  },
  {
    code: 'MO',
    name: 'Missouri',
    freeCamping: 'Free now; permit starts March 2027',
    tone: 'limited',
    freeCampingDetail:
      'More than 320 of about 1,000 conservation areas allow primitive camping, mostly first-come, first-served. State parks allow camping only in designated sites with fees.',
    permits: 'No permit now; $5 permit from March 2027',
    permitsDetail:
      'Conservation area camping is free without a permit until March 2027. Starting in March 2027, a $5 permit is required for up to 5 days and up to 10 people. Groups over 10 also need a Special Use Permit. State parks charge camping fees and take reservations.',
    stayLimit: '14 days now; 5-day permits from March 2027',
    stayLimitDetail:
      'Conservation areas currently allow 14 consecutive days in any 30-day period and 30 days per calendar year. From March 2027, each $5 permit covers up to 5 days, with a limit of 3 consecutive permits and 6 permits per year. State parks allow 15 days in any 30 consecutive days at one park.',
    sourceName: 'Missouri Department of Conservation',
    sourceUrl: 'https://mdc.mo.gov/newsroom/campers-will-need-permits-camp-mdc-areas-starting-march',
    moreSources: [
      { name: 'MDC: camping on conservation areas', url: 'https://mdc.mo.gov/discover-nature/activities/camping' },
      { name: 'Missouri State Parks: camping', url: 'https://mostateparks.com/activity/camping' },
    ],
    note: 'Conservation area camping rules are on the MDC camping page; state park information is at mostateparks.com. Federal land is separate.',
  },
  {
    code: 'MT',
    name: 'Montana',
    freeCamping: 'Allowed on state trust land with license',
    tone: 'limited',
    freeCampingDetail:
      'The Department of Natural Resources and Conservation allows dispersed camping on state trust land within 200 feet of a customary access point or navigable water for tents, or 50 feet for vehicles and trailers. A Conservation License is required, and camping is limited to 2 days on leased land. State parks allow camping only in designated sites with fees.',
    permits: 'Conservation License required for trust land',
    permitsDetail:
      'A Conservation License is required to recreate on state trust land. Group camping needs a Special Recreational Use License. State park campsites require payment or a reservation.',
    stayLimit: '16 days per 30 (unleased); 2 days leased',
    stayLimitDetail:
      'State trust land allows 2 consecutive days on leased or licensed land and 16 days per 30-day period on unleased land and in designated campgrounds. Fish, Wildlife and Parks state parks allow 7 nights per 30 in peak season and 14 nights off-season. Wildlife management areas have separate rules.',
    sourceName: 'Montana Department of Natural Resources and Conservation',
    sourceUrl: 'https://dnrc.mt.gov/TrustLand/public-use/Camping',
    moreSources: [
      { name: 'Montana Fish, Wildlife and Parks: state park fees and general information', url: 'https://fwp.mt.gov/stateparks/fees-and-general-information' },
    ],
    note: 'State parks and wildlife management areas are managed by Fish, Wildlife and Parks with separate rules. Federal BLM and Forest Service rules are separate.',
  },
  {
    code: 'NE',
    name: 'Nebraska',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive camping is allowed on state wildlife management areas unless posted or restricted. State parks, recreation areas, and historical parks allow camping only in designated sites.',
    permits: 'No permit on WMAs; state parks require entry permit and camping fee',
    permitsDetail:
      'Wildlife management area access is free with no entry permit; group camping needs written permission. State park camping requires a Motor Vehicle Park Entry Permit plus camping fees or a reservation.',
    stayLimit: '14 days',
    stayLimitDetail:
      'Wildlife management areas and state parks both allow a maximum of 14 consecutive days within any 30-day period unless otherwise posted.',
    sourceName: 'Nebraska Game and Parks Commission',
    sourceUrl: 'https://outdoornebraska.gov/conservation/land-management/wildlife-management-areas',
    moreSources: [
      { name: 'Nebraska State Parks: campground policy', url: 'https://outdoornebraska.gov/parks/go-camping/campground-policy' },
    ],
    note: 'Wildlife management area rule 163 Neb. Admin. Code ch. 4 §018; state park rule ch. 5 §001. Some areas restrict camping during firearm deer season.',
  },
  {
    code: 'NV',
    name: 'Nevada',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'Nevada State Parks allow camping only in designated campgrounds or areas unless the park supervisor approves otherwise. Some parks permit primitive open or shoreline camping within the park, such as Lahontan and South Fork. Park entrance and camping fees apply.',
    permits: 'Park entrance and camping fee; no camping permit',
    permitsDetail:
      'Campers pay park entrance and per-night camping fees. Camping is allowed only in designated camping areas unless the park supervisor approves otherwise.',
    stayLimit: '14 days per 30-day period',
    stayLimitDetail:
      'State park camping is capped at 14 days in any 30-day period per park, though individual parks may set shorter limits (some are 7 days per 30).',
    sourceName: 'Nevada Division of State Parks',
    sourceUrl: 'https://parks.nv.gov/about/reservations',
    moreSources: [
      { name: 'Lahontan Reservoir State Recreation Area', url: 'https://parks.nv.gov/parks/lahontan' },
      { name: 'South Fork State Recreation Area', url: 'https://parks.nv.gov/parks/south-fork' },
    ],
    note: 'Rules are in NAC Chapter 407 (stay limit NAC 407.080). Federal BLM land has separate rules.',
  },
  {
    code: 'NH',
    name: 'New Hampshire',
    freeCamping: 'Not allowed on state land',
    tone: 'none',
    freeCampingDetail:
      'Camping is not allowed in New Hampshire state forests except in areas designated as state park campsites.',
    permits: 'Camping permit and registration required',
    permitsDetail:
      'Campers must register with Division of Parks and Recreation staff or the campground host to get a camping permit. Campsites are reserved through the state reservation system.',
    stayLimit: '14 days',
    stayLimitDetail:
      'Camping permits have a maximum duration of 14 consecutive days at all campgrounds. Hampton Beach and Ellacoya limit stays to 14 cumulative days between Memorial Day and Labor Day. Extensions are allowed only when occupancy is below 60%.',
    sourceName: 'New Hampshire Division of Parks and Recreation',
    sourceUrl: 'https://www.nhstateparks.org/find-camping-lodging/camping-policies',
    moreSources: [
      { name: 'NH DNCR: visitor safety in state forests', url: 'https://www.dncr.nh.gov/news-and-media/know-you-go-visitor-safety-priority-nh-state-forests' },
      { name: 'NH Administrative Rules Ncr 700 (Parks)', url: 'https://www.nhstateparks.org/NHStateParks/media/NHStateParks/PDFs/Admin%20Rules/NCR-Parks-1-2026.pdf' },
    ],
    note: 'State forest camping rule N.H. Admin. Code Ncr 732.02–732.03 (formerly Res 7302).',
  },
  {
    code: 'NJ',
    name: 'New Jersey',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'Camping is allowed only in areas designated by the State Park Service. Free dispersed camping is not allowed. State wilderness camping is available at Round Valley Recreation Area, with hike-in or boat-in sites and a permit and fee required.',
    permits: 'Permit required',
    permitsDetail:
      'A camping permit and site assignment must be obtained before camping. Reservations and fees apply; Round Valley wilderness campers check in at the park office for permits.',
    stayLimit: '14 nights',
    stayLimitDetail:
      'The initial stay is limited to 14 consecutive nights per area. Extensions of up to 7 nights may be granted after vacating for 7 nights, up to 40 nights per calendar year.',
    sourceName: 'New Jersey State Park Service',
    sourceUrl: 'https://www.nj.gov/dep/parksandforests/parks/camprules.html',
    moreSources: [
      { name: 'N.J.A.C. 7:2 (State Park Service rules)', url: 'https://dep.nj.gov/wp-content/uploads/rules/rules/njac7_2.pdf' },
      { name: 'Round Valley Recreation Area', url: 'https://dep.nj.gov/parksandforests/state-park/round-valley-recreation-area' },
    ],
    note: 'State Park Service campgrounds are fee-based. Rule N.J.A.C. 7:2-6.',
  },
  {
    code: 'NM',
    name: 'New Mexico',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State parks require camping in designated areas with a paid camping permit; primitive sites cost $10–$15 per night, not free. State trust lands are open to camping only for licensed hunters in designated areas, or with lessee or Commissioner permission. Wildlife management areas restrict camping to designated areas.',
    permits: 'Park camping permit or fee; hunting license for trust lands',
    permitsDetail:
      'State parks issue a camping permit upon entry after fees are paid. On state trust land, camping requires a valid hunting license and is limited to State Land Office designated campsites. Wildlife management areas require a license or valid access authorization.',
    stayLimit: '14 consecutive days',
    stayLimitDetail:
      'State parks allow up to 14 consecutive days through April 30, 2027; State Parks raised the limit from 7 to 14 in 2026. Under 19.5.2.12 NMAC, the standard limit is 7 days per 20 from May 1 through September 30 and 14 days per 20 from October 1 through April 30. State trust land allows up to 14 consecutive days for hunters at designated sites; wildlife management areas allow 14 consecutive days unless a longer hunt period is licensed.',
    sourceName: 'New Mexico State Parks',
    sourceUrl: 'https://www.emnrd.nm.gov/spd/activities/camping/',
    moreSources: [
      { name: 'New Mexico State Parks: extended camping stays (2026)', url: 'https://www.emnrd.nm.gov/spd/blog/2026/07/31/state-parks-extending-camping-stays-waiving-some-fees/' },
      { name: 'New Mexico State Land Office: hunting', url: 'https://www.nmstatelands.org/hunting/' },
      { name: 'New Mexico Game and Fish: land rules', url: 'https://wildlife.dgf.nm.gov/download/general-sgc-land-rules/' },
    ],
    note: 'Trust land rules are at nmstatelands.org/hunting; wildlife management area rules are at wildlife.dgf.nm.gov. Federal land is separate.',
  },
  {
    code: 'NY',
    name: 'New York',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive and backcountry camping is allowed on many Department of Environmental Conservation lands, including Forest Preserve lands in the Adirondacks and Catskills and state forests outside the Preserve. It is prohibited on Unique Areas and wildlife management areas.',
    permits: 'No permit for short stays',
    permitsDetail:
      'Primitive tent sites and lean-tos are first-come, first-served with no reservation. A Forest Ranger permit is required for stays over 3 nights in one place or groups of 10 or more.',
    stayLimit: '3 nights',
    stayLimitDetail:
      'Camping for more than 3 nights at one place requires a Forest Ranger permit. Rules also restrict camping above 4,000 feet in the Adirondacks and within 150 feet of water, roads, or trails.',
    sourceName: 'New York State Department of Environmental Conservation',
    sourceUrl: 'https://dec.ny.gov/things-to-do/camping/primitive',
    note: 'Specific Forest Preserve units may have extra rules.',
  },
  {
    code: 'NC',
    name: 'North Carolina',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'State parks allow camping only in designated areas with reservations, and there is no dispersed camping except zone camping at Elk Knob State Park. State forests allow camping only in designated areas or under permit. Game lands may allow camping in posted camping areas under Wildlife Resources Commission rules.',
    permits: 'Permit or reservation required',
    permitsDetail:
      'State parks require a paid camping reservation. State forests require a permit for camping (some free). Wildlife Resources Commission game lands have separate rules.',
    stayLimit: '14 nights',
    stayLimitDetail:
      'State parks allow a maximum of 14 nights within any 30-day period. State forest camping without a permit is limited to one 24-hour period. Game lands follow Wildlife Resources Commission rules.',
    sourceName: 'North Carolina Division of Parks and Recreation',
    sourceUrl: 'https://www.ncparks.gov/about-us/guidelines-park-rules-and-regulations',
    moreSources: [
      { name: 'N.C. Forest Service: state forest rules', url: 'https://www.ncagr.gov/divisions/nc-forest-service/state-forest-rules/open' },
    ],
    note: 'The N.C. Forest Service and Wildlife Resources Commission manage state forests and game lands with their own permit rules. National forests are federal and separate.',
  },
  {
    code: 'ND',
    name: 'North Dakota',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive camping is allowed on most state wildlife management areas unless posted, and backcountry camping is allowed in all state forests. State parks require camping in designated sites.',
    permits: 'No permit for WMA or state forest primitive camping; park fees apply',
    permitsDetail:
      'Wildlife management area primitive camping needs no permit; only group activities of 25 or more need a permit. State forest backcountry camping is free, while developed forest campgrounds cost $20 per night and require registration. State parks require a vehicle entrance permit and campsite fee or reservation.',
    stayLimit: '10 consecutive days (WMAs)',
    stayLimitDetail:
      'Wildlife management areas allow 10 consecutive days; some areas are closed to camping or closed on certain days. State parks allow 14 nights in any 30-day period and require a vehicle entrance permit. State forests allow 14 days and prohibit leaving a camp unattended for more than 24 hours.',
    sourceName: 'North Dakota Game and Fish Department',
    sourceUrl: 'https://gf.nd.gov/wma',
    moreSources: [
      { name: 'North Dakota Parks and Recreation: FAQ', url: 'https://www.parkrec.nd.gov/faq' },
      { name: 'North Dakota Forest Service: state forest rules', url: 'https://www.ndsu.edu/ndfs/state-forest-rules' },
    ],
    note: 'Wildlife management area rule NDAC 30-04-02-11. State forests and state parks are managed by other state agencies. Federal land is separate.',
  },
  {
    code: 'OH',
    name: 'Ohio',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive and backpack campsites exist at several state parks and state forests: Burr Oak, East Fork, and Tar Hollow are state parks; Shawnee and Zaleski are state forests; Mohican-Memorial is park-and-pack. Camping is allowed only in designated areas, not as open dispersed camping.',
    permits: 'Self-registration permit; reservations at some forests',
    permitsDetail:
      'Backpack trail camps use free self-registration permits at trailheads, with a 10-person limit and no reservations. Hocking Horse Campground and the 7 Mohican-Memorial park-and-pack sites require a free digital permit through the Forestry reservation system.',
    stayLimit: '14 days in any 30-day period',
    stayLimitDetail:
      'State park and state forest campground stays are capped at 14 days per 30 days. Backpack trail rules also cap stays at 14 days per 30 days.',
    sourceName: 'Ohio Department of Natural Resources',
    sourceUrl: 'https://ohiodnr.gov/go-and-do/plan-a-visit/primitive-camping',
    moreSources: [
      { name: 'ODNR: state forest camping reservations', url: 'https://ohiodnr.gov/discover-and-learn/safety-conservation/about-ODNR/forestry/state-forest-management/state-forest-camping-reservations' },
      { name: 'Tar Hollow State Forest backpack map', url: 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/tarhollow_backpack.pdf' },
    ],
    note: 'Wayne National Forest is federal and has separate rules.',
  },
  {
    code: 'OK',
    name: 'Oklahoma',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Short-term or primitive camping is allowed on most Wildlife Department wildlife management areas, subject to area-specific closures. State parks allow camping in designated campsites, some of them primitive.',
    permits: 'Permit only for some areas; state parks charge camping fees',
    permitsDetail:
      'Wildlife management area camping generally needs no daily permit. A Land Access Permit is required for Honobia Creek, Three Rivers, Herron Family, and OLAP properties. State parks require camping fees and a Use Permit for primitive camping or longer stays.',
    stayLimit: '16 consecutive days',
    stayLimitDetail:
      'Wildlife management areas allow a maximum of 16 consecutive days and 21 days total in any 30-day period; some areas allow 3 or 14 days. State parks allow a maximum of 14 consecutive days at the same campsite or campground under an emergency rule effective November 6, 2026; a longer stay in the same park unit needs a permit.',
    sourceName: 'Oklahoma Department of Wildlife Conservation',
    sourceUrl: 'https://www.wildlifedepartment.com/hunting/regs/department-managed-area-rules',
    moreSources: [
      { name: 'Oklahoma Tourism and Recreation: emergency rules (2026)', url: 'https://d1pk12b7bb81je.cloudfront.net/files/OTRD+Emergency+Rules+2026.pdf' },
    ],
    note: 'Wildlife management area rule OAC 800:30-1-4. State park emergency rule effective November 6, 2026 (OAC 725:30-8-4 and 725:30-16-3). Several wildlife management areas are closed to overnight camping.',
  },
  {
    code: 'OR',
    name: 'Oregon',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Dispersed camping is allowed year-round on Oregon Department of Forestry state forests with no fee or permit. State parks allow camping only in designated campgrounds with fees. State Lands Department lands have a 30-day camping limit.',
    permits: 'None on state forests; state parks require fees and reservations',
    permitsDetail:
      'The Department of Forestry states that no fee or permit is required for dispersed camping on state forests, though the Forester may require permits for campgrounds and designated areas. State park campsites require payment and can be reserved.',
    stayLimit: '14 days out of 35 (state forests)',
    stayLimitDetail:
      'State forest rule: no more than 14 days out of any 35-day period and 42 days in 12 months. State parks allow 14 nights in a 30-night span per park.',
    sourceName: 'Oregon Department of Forestry',
    sourceUrl: 'https://www.oregon.gov/odf/recreation/Pages/camp.aspx',
    moreSources: [
      { name: 'OAR 736-010-0020 (state park camping limit)', url: 'https://secure.sos.state.or.us/oard/viewSingleRule.action?ruleVrsnRsn=311380' },
      { name: 'Oregon DSL: land recreation', url: 'https://www.oregon.gov/dsl/lands/Pages/land-recreation.aspx' },
    ],
    note: 'State park limits are in OAR 736-010-0020; State Lands Department lands are limited to 30 days. Federal land is separate.',
  },
  {
    code: 'PA',
    name: 'Pennsylvania',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Backpack and primitive camping is allowed in most areas of state forests without a fee, and often without a permit for a single night. A free permit is needed for stays over one night, designated permit-required sites, campfires in spring fire season, or vehicle-supported camping. Motorized roadside camping is allowed only at designated sites for a fee, and state parks require reservations.',
    permits: 'Free permit for many sites; paid permit for roadside camping',
    permitsDetail:
      'A free state forest primitive camping permit is required for stays of more than one night at a location, at permit-required sites, or when using a vehicle. Motorized roadside camping requires a paid permit or reservation at designated campsites.',
    stayLimit: '7 nights',
    stayLimitDetail:
      'State forest camping permits are valid for no more than 7 consecutive nights. Campers must then vacate for 48 hours and remove all vehicles and equipment from state forest land.',
    sourceName: 'Pennsylvania Department of Conservation and Natural Resources',
    sourceUrl:
      'https://www.pa.gov/agencies/dcnr/recreation/what-to-do/stay-overnight/backpacking-and-primitive-camping',
    moreSources: [
      { name: 'DCNR: motorized roadside camping', url: 'https://www.pa.gov/agencies/dcnr/recreation/what-to-do/stay-overnight/motorized-roadside-camping' },
    ],
    note: 'The 7-night and 48-hour rule is on the DCNR motorized roadside camping page and in the DCNR Bureau of Forestry camping brochure. Camp at least 200 feet from roads, 25 feet from trails, and 100 feet from water, and not in designated Natural Areas. Allegheny National Forest is federal and separate.',
  },
  {
    code: 'RI',
    name: 'Rhode Island',
    freeCamping: 'Not allowed outside designated areas',
    tone: 'none',
    freeCampingDetail:
      'Camping is allowed only in designated camping areas with official written permission from the park facility. There is no dispersed camping on state parks or management areas.',
    permits: 'Permit and reservation required',
    permitsDetail:
      'A camping permit is required and is issued through the state campground reservation system. Permit holders must be 18 or older and check in at the permit office.',
    stayLimit: '14 nights',
    stayLimitDetail:
      'In peak season, the maximum is 14 nights within any 21-day period (7 nights at Charlestown Breachway and East Beach), with a required 7-night break. Off-peak allows 21 nights within 28 days.',
    sourceName: 'Rhode Island Division of Parks and Recreation',
    sourceUrl: 'https://riparks.ri.gov/campgrounds/camping-policies',
    moreSources: [
      { name: '250-RICR-100-00-1: Rules and Regulations for the Management of State Parks and Management Areas', url: 'https://rules.sos.ri.gov/Regulations/part/250-100-00-1' },
    ],
    note: 'Rule 250-RICR-100-00-1 §1.13. There is no statewide free primitive camping rule; designated campgrounds only.',
  },
  {
    code: 'SC',
    name: 'South Carolina',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State parks allow camping only in designated campgrounds and backcountry or trailside sites, with fees and reservations. Sand Hills State Forest offers primitive campsites by reservation, not free dispersed camping.',
    permits: 'Reservation required',
    permitsDetail:
      'State park campsites and trailside or primitive sites require reservations and payment. State forest campsites at Sand Hills are booked through the forest office, and a recreation permit is needed for most activities.',
    stayLimit: '14 nights',
    stayLimitDetail:
      'The maximum stay on a state park campsite is 14 nights. State law caps occupancy at 14 consecutive days without department permission.',
    sourceName: 'South Carolina State Parks',
    sourceUrl: 'https://southcarolinaparks.com/rules-regulations',
    moreSources: [
      { name: 'South Carolina Forestry Commission: Sand Hills State Forest campsites', url: 'https://www.scfc.gov/state-lands/sand-hills-state-forest/sand-hills-state-forest-campsite-information' },
      { name: 'S.C. Code Title 51, Chapter 3 (state parks)', url: 'https://www.scstatehouse.gov/code/t51c003.php' },
    ],
    note: 'State forest camping is managed by the South Carolina Forestry Commission. National forest dispersed camping is federal and separate.',
  },
  {
    code: 'SD',
    name: 'South Dakota',
    freeCamping: 'Not allowed outside established campgrounds',
    tone: 'none',
    freeCampingDetail:
      'On Game, Fish and Parks lands, camping is allowed only in established or designated campgrounds. There is no dispersed camping.',
    permits: 'Camping permit and park entrance license required',
    permitsDetail:
      'State park, recreation area, and lakeside campgrounds require a camping permit year-round plus a park entrance license for motor vehicles. Reservations are recommended.',
    stayLimit: '14 consecutive nights',
    stayLimitDetail:
      'Campers may not stay at a designated campground site more than 14 consecutive nights without written permission.',
    sourceName: 'South Dakota Game, Fish and Parks',
    sourceUrl: 'https://gfp.sd.gov/UserDocs/nav/park-times.pdf',
    note: 'Camping rules are in ARSD 41:03:01:15 and 41:03:03:03. Federal land is separate.',
  },
  {
    code: 'TN',
    name: 'Tennessee',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'State forest camping is allowed only at designated locations; the District Forester may issue written permits for backcountry or isolated sections. State parks and wildlife management areas likewise allow camping only in designated areas with permission.',
    permits: 'Written permit required',
    permitsDetail:
      'Backcountry camping on state forests requires a written permit from the District Forester. State park backcountry permits are issued at the park manager’s discretion. Wildlife Resources Agency wildlife management area camping needs area manager permission.',
    stayLimit: 'Varies by site',
    stayLimitDetail:
      'State forest rules set no fixed day limit; the forester sets limits. State park camping limits are set by the park manager and posted, under Tenn. Comp. R. & Regs. 0400-02-02-.05. TWRA wildlife management area camping is capped at 3 weeks per stay.',
    sourceName: 'Tennessee Division of Forestry',
    sourceUrl: 'https://www.tn.gov/agriculture/forests/state-forests/forestry-rules.html',
    moreSources: [
      { name: 'Tennessee State Parks: rules and policies', url: 'https://tnstateparks.com/about/policies' },
      { name: 'Tennessee Wildlife Resources Agency: wildlife management areas', url: 'https://www.tn.gov/twra/wildlife-management-areas.html' },
    ],
    note: 'Backcountry permits: state forest from the District Forester; state park from the park manager under 0400-02-02-.05; TWRA from the area manager. Cherokee National Forest and Great Smoky Mountains National Park are federal and separate.',
  },
  {
    code: 'TX',
    name: 'Texas',
    freeCamping: 'Allowed with paid permit on some lands',
    tone: 'limited',
    freeCampingDetail:
      'Primitive camping is offered on many Parks and Wildlife Department wildlife management areas and public hunting lands, generally in designated campsites. State parks allow camping only in designated campsites.',
    permits: 'Annual Public Hunting or Limited Public Use permit required',
    permitsDetail:
      'Access to TPWD public hunting lands generally requires the $48 Annual Public Hunting Permit or the $12 Limited Public Use Permit, which covers non-hunting camping. Exception: on U.S. Forest Service units 901–905, only hunters need the $48 APH Permit. State park camping requires a reservation and park entrance fee; some parks require a camping permit.',
    stayLimit: '14 consecutive days',
    stayLimitDetail:
      'Public hunting lands and wildlife management areas allow 14 consecutive days on a unit or 21 days in a 30-day period. Camps cannot be left unattended for more than 24 hours. State parks generally allow 14 consecutive days, though some parks differ.',
    sourceName: 'Texas Parks and Wildlife Department',
    sourceUrl: 'https://tpwd.texas.gov/huntwild/hunt/public/annual_public_hunting/need-to-know/',
    moreSources: [
      { name: 'Texas State Parks: frequently asked questions', url: 'https://tpwd.texas.gov/state-parks/park-information/frequently-asked-questions' },
    ],
    note: 'Camp only in designated campsites on most units; unattended camps have a 24-hour limit. State park stay rules: tpwd.texas.gov/state-parks.',
  },
  {
    code: 'UT',
    name: 'Utah',
    freeCamping: 'Allowed on most trust lands',
    tone: 'good',
    freeCampingDetail:
      'The Trust Lands Administration allows low-impact camping on most trust lands at existing campsites, at least 100 feet from water. Some areas have a shorter 7-day limit or are closed to camping. State parks allow camping only in designated sites with fees.',
    permits: 'No permit up to 15 days; right of entry after',
    permitsDetail:
      'No permit is needed for short-term camping on trust land. Stays longer than 15 days need a Right of Entry permit. State parks require camping fees and reservations; Fish and Wildlife management areas require a hunting/fishing license or a free digital access permit in some counties, with the requirement phasing in statewide by July 2028.',
    stayLimit: '15 consecutive days (trust land)',
    stayLimitDetail:
      'Trust land allows up to 15 consecutive days, with a 7-day limit in some areas and closures in others. Any use longer than 15 days needs a Right of Entry permit. State parks allow 14 days in any 30-day period per park (extensions possible at the manager’s discretion). Fish and Wildlife management areas allow 10 consecutive days, or 10 days in any 30-day period, unless posted.',
    sourceName: 'Utah Trust Lands Administration',
    sourceUrl: 'https://trustlands.utah.gov/trust-lands-and-you',
    moreSources: [
      { name: 'Utah State Parks: rules and FAQ', url: 'https://stateparks.utah.gov/rules-and-faq' },
      { name: 'Utah Admin. Rule R657-28 (use of division lands)', url: 'https://adminrules.utah.gov/public/rule/R657-28/Current%20Rules' },
    ],
    note: 'The Trust Lands Administration does not list a camping fee for short-term trust-land stays. State parks rule R651-606; wildlife management area rule R657-28. Federal BLM and Forest Service rules are separate.',
  },
  {
    code: 'VT',
    name: 'Vermont',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive camping is allowed in designated areas of selected state forests, some undeveloped state parks, and some wildlife management areas. Campers must backpack in at least 1,000 feet from any road. Vermont does not offer free dispersed car camping on state lands.',
    permits: 'No permit for small groups',
    permitsDetail:
      'Permits are not required for primitive camping. Groups of 11 or more must get a permit from the District Office.',
    stayLimit: '3 nights',
    stayLimitDetail:
      'Camping is allowed up to 3 consecutive nights in the same area. Camping is prohibited above 2,500 feet unless otherwise designated and must be at least 100 feet from water.',
    sourceName: 'Vermont Department of Forests, Parks and Recreation',
    sourceUrl: 'https://fpr.vermont.gov/recreation/activities/camping/primitive-camping',
    note: 'Primitive camping is allowed only in designated areas. There are no reservations or assigned sites.',
  },
  {
    code: 'VA',
    name: 'Virginia',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Temporary dispersed primitive camping is allowed on many Department of Wildlife Resources wildlife management areas when campers are engaged in authorized activities. State forests do not allow camping except under a special group permit, and state parks require reservations and fees.',
    permits: 'Camping authorization required on WMAs',
    permitsDetail:
      'A $10 camping authorization is required to camp on Department of Wildlife Resources wildlife management areas and is obtained through Go Outdoors Virginia or a license agent. Visitors 17 and older also need a valid Virginia hunting, fishing, or trapping license, boat registration, or DWR Access Permit.',
    stayLimit: '14 nights',
    stayLimitDetail:
      'Primitive camping on Department of Wildlife Resources lands is limited to 14 consecutive nights and no more than 14 nights in any 28-day period.',
    sourceName: 'Virginia Department of Wildlife Resources',
    sourceUrl: 'https://dwr.virginia.gov/camping-on-wmas/',
    moreSources: [
      { name: '4VAC15-20-155 (camping on department lands)', url: 'https://law.lis.virginia.gov/admincode/title4/agency15/chapter20/section155/' },
      { name: 'Virginia Department of Forestry: state forests recreation', url: 'https://www.dof.virginia.gov/education-and-recreation/state-forests/recreation-and-hunting' },
      { name: 'Virginia State Parks: camping', url: 'https://www.dcr.virginia.gov/state-parks/camping' },
    ],
    note: 'Camping is banned at Guinea Marsh and Land’s End WMAs and within 300 feet of boat ramps and fishing lakes. Rule 4VAC15-20-155. George Washington-Jefferson National Forest is federal and separate.',
  },
  {
    code: 'WA',
    name: 'Washington',
    freeCamping: 'Allowed on some state lands; pass required',
    tone: 'limited',
    freeCampingDetail:
      'The Department of Natural Resources manages about 80 primitive, first-come campgrounds with no nightly fee, but a Discover Pass is required. Dispersed camping is allowed on some state forests, but not others such as Green Mountain and Tahuya. State parks allow camping only in designated campgrounds with fees.',
    permits: 'Discover Pass for DNR; state park camping fee or reservation',
    permitsDetail:
      'Department of Natural Resources campsites cost no extra beyond a valid Discover Pass; only Elbe Hills ORV has reservable sites. State parks charge camping fees and take reservations or first-come campers.',
    stayLimit: '10 days per 30-day period',
    stayLimitDetail:
      'State parks limit stays to 10 nights in one park per 30 days and 90 nights per calendar year. Department of Natural Resources campsites allow 10 days per 30 unless posted. Green Mountain and Tahuya allow 5 consecutive days and 15 days per calendar year.',
    sourceName: 'Washington Department of Natural Resources',
    sourceUrl: 'https://dnr.wa.gov/recreation/where-go-what-do',
    moreSources: [
      { name: 'DNR: Green Mountain and Tahuya state forests', url: 'https://dnr.wa.gov/forest-and-trust-lands/green-mountain-and-tahuya-state-forest' },
      { name: 'WAC 352-32-030 (state park camping)', url: 'https://apps.leg.wa.gov/wac/default.aspx?cite=352-32-030' },
    ],
    note: 'State parks rule WAC 352-32-030(7); DNR camping rule WAC 332-52-300. The Discover Pass has a fee. Federal BLM and Forest Service rules are separate.',
  },
  {
    code: 'WV',
    name: 'West Virginia',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'Camping on Division of Natural Resources wildlife management areas is allowed only in designated areas, with campsite fees paid before occupancy. State park and state forest campgrounds allow camping only at designated, numbered campsites.',
    permits: 'Camping permit required',
    permitsDetail:
      'Wildlife management areas with camping areas require a permit and fee, with rules posted at each area. State park and state forest campgrounds require registration and a camping permit or fee; state parks take campsite reservations.',
    stayLimit: '14 consecutive nights',
    stayLimitDetail:
      'State park and state forest campground campsites are limited to 14 consecutive nights. After Labor Day through May 1, the area superintendent may allow a longer stay when campsites are vacant.',
    sourceName: 'West Virginia Division of Natural Resources',
    sourceUrl: 'https://wvdnr.gov/lands-waters/wildlife-management-areas/rules-and-regulations',
    moreSources: [
      { name: '58 CSR 32 (state park and state forest campgrounds)', url: 'https://apps.sos.wv.gov/adlaw/csr/readfile.aspx?DocId=58050&Format=PDF' },
      { name: 'West Virginia State Parks: camping', url: 'https://wvstateparks.com/stay/camping/' },
    ],
    note: 'Wildlife management area camping rules are 58 CSR 70; state park and state forest campground rules are 58 CSR 32. Camp only in designated areas. Monongahela National Forest is federal and has separate rules.',
  },
  {
    code: 'WI',
    name: 'Wisconsin',
    freeCamping: 'Allowed on some state lands',
    tone: 'good',
    freeCampingDetail:
      'Primitive “remote” camping is offered on certain northern state forests and wildlife areas, mostly at water- or hike-in sites. Camping elsewhere on Department of Natural Resources land is limited to designated campgrounds.',
    permits: 'Varies by site; a free permit is often required',
    permitsDetail:
      'Most remote or backpack sites require a free DNR special camp permit, often filed with the property office. Some sites need no permit.',
    stayLimit: 'Varies by property',
    stayLimitDetail:
      'Family campgrounds are capped at 14 days in any 21 days. Some remote sites, such as Peshtigo River, allow only one night.',
    sourceName: 'Wisconsin Department of Natural Resources',
    sourceUrl: 'https://dnr.wisconsin.gov/topic/parks/camping/remote',
    moreSources: [
      { name: 'Wisconsin DNR: camping rules', url: 'https://dnr.wisconsin.gov/topic/parks/camping/rules' },
    ],
    note: 'Chequamegon-Nicolet National Forest is federal and has separate Forest Service rules.',
  },
  {
    code: 'WY',
    name: 'Wyoming',
    freeCamping: 'Limited on state land',
    tone: 'limited',
    freeCampingDetail:
      'Overnight camping and open fires are prohibited on Wyoming state trust lands managed by the Office of State Lands and Investments. State parks allow camping in designated areas with a paid permit. Game and Fish wildlife habitat management areas allow free, first-come camping in designated areas.',
    permits: 'State park camping permit; trust land special use permit; WHMA camping free',
    permitsDetail:
      'State parks require a valid camping permit and fee or reservation. Game and Fish wildlife habitat management areas allow free, first-come camping in designated areas. State trust lands need a special use lease or permit for any camping.',
    stayLimit: '14 days per 30-day period',
    stayLimitDetail:
      'State parks allow 14 nights in a rolling 30-day period per park. Wildlife habitat management areas and public access areas allow 14 days unless a shorter posted limit applies, then campers must vacate for at least 72 hours. A camp cannot be left unattended for more than 48 hours.',
    sourceName: 'Wyoming Office of State Lands and Investments',
    sourceUrl: 'https://lands.wyo.gov/resources/frequently-asked-questions',
    moreSources: [
      { name: 'Wyoming State Parks rules (2026)', url: 'https://wyoleg.gov/AgencyRules/ARR26-002.pdf' },
      { name: 'WGFD: camping on WHMAs and public access areas', url: 'https://wgfd.wyo.gov/Ask-Game-and-Fish/span-id-docs-internal-guid-2781a06a-7fff-4130-667a' },
    ],
    note: 'State parks are at wyoparks.wyo.gov (14 days per 30). Game and Fish wildlife habitat management areas are covered by Chapter 23 (14 days). Federal land is separate.',
  },
];

export const STATE_RULE_BY_CODE: Record<string, StateRule> = Object.fromEntries(
  STATE_RULES.map((rule) => [rule.code, rule]),
);
