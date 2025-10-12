const puppeteer = require("puppeteer");
const { google } = require("googleapis");
const path = require("path");

// Can be set through the GUI, but not currently in use in this version. This cookie is set when puppeteer logs into your account @ realtor.ca
let FRESH_COOKIE = process.argv[2] ?? ""; 


//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
////////////////////////////////// The following variables must be set ///////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

// Headers here represent the same order they will be displayed within GOOGLE SHEETS
const HEADERS = [
 /*0*/  {label:"Mls Number", default:''},
 /*1*/  {label:"Inquire", default:'FALSE'},
 /*2*/  {label:"Visited",default:'FALSE'},
 /*3*/  {label:"Our Order",default:'0'},
 /*4*/  {label:"Listing/Photo",default:''},
 /*5*/  {label:"Address",default:''},
 /*6*/  {label:"Details",default:''},

 /*12*/ {label:"Price",default:''},
 /*13*/ {label:"Maintanence Fees",default:''},
 /*11*/ {label:"Square feet",default:''},
 /*8*/  {label:"Age Of Building",default:''},

 /*7*/  {label:"Open House",default:''},
 /*9*/  {label:"Bedrooms",default:''},
 /*10*/ {label:"Bathrooms",default:''},

 /*14*/ {label:"Annual Property Taxes",default:''},
 /*15*/ {label:"Parking",default:''},
 /*16*/ {label:"Ammenities",default:''},
 /*17*/ {label:"Day On Realtorca",default:'0'},
 /*18*/ {label:"Pets",default:''},
 /*19*/ {label:"Diff",default:''},
 /*20*/ {label:"Notes",default:''},
];

// Realtor.ca personal paraments 
const USER_EMAIL='_REALTORCA_USER_EMAIL_';
const USER_PASSWORD='_REALTORCA_USER_PASS_';

// Property filters  
const FETCH_COUNT = `400`; // This appears to be the around limit that may be returned within a single request 
const FETCH_MAX_PRICE= `700000`;
const FETCH_MIN_SQUARE_FEET= `850`;
const FETCH_MIN_BEDROOMS= `2`;
const FETCH_MIN_AGE=`1990`;

// Property filters - location  
const FETCH_ZOOM_LEVEL='14';
const FETCH_LATITUDE_MAX='49.21651';
const FETCH_LATITUDE_MIN='49.16098';
const FETCH_LONGITUDE_MAX='-122.77063';
const FETCH_LONGITUDE_MIN='-122.87483';

// Google docs / cloud setup 
// The spreadsheet ID and range you want to interact with.
// You can find the spreadsheet ID in the URL:
// https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit
const SPREADSHEET_ID = "_GOOGLE_SHEETS_SPREADSHEET_ID_";
const RANGE = "_GOOGLE_SHEETS_RANGE_"; 
const LOG_RANGE = "_GOOGLE_SHEETS_LOG_RANGE_";

// Path to your service account key file (google)
const KEY_FILE_PATH = path.join(__dirname, "credentials.json");
// Scopes required for the Sheets API. ('spreadsheets' allows read/write access.)
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

const getCol=(colLabel)=>{
  let col = HEADERS.find(({label})=>label===colLabel);
  col.index= HEADERS.findIndex(({label})=>label===colLabel);
  return col; 
}    

const objectToFormData = (obj) => {
  const formData = new FormData();
  Object.entries(obj).forEach(([key, value]) => {
    formData.append(key, value);
  });
  return formData;
};

/** Fetch the main geo-location listing results. All entries that fit our parameters*/
async function fetchRealtorCaData() {
  console.log('fetchRealtorCaData()');
  
  try {
    let _d = await fetch(
      "https://api2.realtor.ca/Listing.svc/PropertySearch_Post",
      {
        headers: {
          accept: "*/*",
          "accept-language":
            "en-US,en-IN;q=0.9,en-GB;q=0.8,en-CA;q=0.7,en;q=0.6",
          "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
          priority: "u=1, i",
          "sec-ch-ua":
            '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
          "sec-ch-ua-mobile": "?0",
          "sec-ch-ua-platform": '"Linux"',
          "sec-fetch-dest": "empty",
          "sec-fetch-mode": "cors",
          "sec-fetch-site": "same-site",
          cookie: FRESH_COOKIE,
          Referer: "https://www.realtor.ca/",
          "Referrer-Policy": "strict-origin-when-cross-origin",
        },
	body: `ZoomLevel=14&LatitudeMax=49.21651&LongitudeMax=-122.77063&LatitudeMin=49.16098&LongitudeMin=-122.87483&Sort=6-D&PropertyTypeGroupID=1&TransactionTypeId=2&PropertySearchTypeId=0&PriceMax=${FETCH_MAX_PRICE}&BedRange=${FETCH_MIN_BEDROOMS}-0&SQFTRange=${FETCH_MIN_SQUARE_FEET}-0&BuildingAgeMin=${FETCH_MIN_AGE}&Currency=CAD&HiddenListingIds=28700190%2C28336672%2C28645124%2C28530809%2C28482208%2C28203722%2C28203720%2C28711683%2C28691593%2C28163733%2C28739706%2C28661636%2C28626926%2C28689634%2C28679187%2C28408683%2C28738230%2C28624485%2C28720833%2C28720562%2C28738229%2C28635792%2C28616136%2C28587651%2C28574252%2C28538607%2C28415078%2C28409005%2C28553496%2C28385806%2C28376341%2C28345350%2C27826817%2C28728998%2C28724294%2C28637363%2C28747918%2C28272295%2C28655929%2C28611781&IncludeHiddenListings=false&FavouriteListingIds=27560209%2C28283143%2C28372868%2C28524429%2C28483348%2C28447690%2C28621236%2C28614973%2C28649720%2C28263332%2C28602916%2C28719700%2C28627289%2C28181514%2C28717658%2C28089833%2C28717258%2C28515558%2C28734058%2C28643808%2C28687538%2C28474775%2C28253459%2C28747728%2C28738982%2C28772814%2C28356871%2C28663263&RecordsPerPage=${FETCH_COUNT}&ApplicationId=1&CultureId=1&Version=7.0&CurrentPage=1`,

        method: "POST"
      },
    );

    let { Results, ...other } = await _d.json();

    if(Object.values(Results).length<1){
        console.error('EXITING. NO DATA RETURNED FROM REALTOR.CA');
        process.exit();
    }

    let nextCsvMap = {};
    for (listing of Results) {
      let {
        Id,
        MlsNumber,
        PublicRemarks: PropertyDescription,
        Building: {
          BathroomTotal,
          Bedrooms,
          SizeInterior,
          StoriesTotal = "N/A",
          Type: BuildingType,
          Ammenities,
          FloorAreaMeasurements,
          ...otherBuilding
        },
        Individual: AssociatedRealtors, //: [ [Object] ],
        Property: {
          Price,
          PropertyType,
          Address, //: [Object],
          Photo, //: [Array],
          Parking, //: [Array],
          ParkingSpaceTotal,
          TypeId,
          OwnershipType,
          OwnershipTypeGroupIds, //: [Array],
          ParkingType,
          PriceUnformattedValue,
          ShortValue,
          PriceChangeTimeOnRealtor,
          PriceChangeTagDateUTC,
        },
        Business, //: {},
        Land, //: {},
        PostalCode,
        HistoricalDataIsCleared,
        ProvinceName,
        RelativeDetailsURL,
        StatusId,
        OpenHouseInsertDateUTC,
        PriceChangeDateUTC,
        PhotoChangeDateUTC,
        Distance,
        RelativeURLEn,
        RelativeURLFr,
        ListingTimeZone,
        ListingBoundary,
        ListingGMT,
        Media,
        InsertedDateUTC,
        TimeOnRealtor,
        Tags,
        UploadedBy,
      } = listing;

      nextCsvMap[MlsNumber] = listing;
    }
    return nextCsvMap;
  } catch (error) {
    console.error(error);
  }
}

// Create an authentication client using the service account credentials.
async function getAuthClient() {
  console.log('getAuthClient()');
  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: KEY_FILE_PATH,
      scopes: SCOPES,
    });

    // The auth.getClient() method retrieves an authenticated JWT client
    // that can be used to make API calls.
    const authClient = await auth.getClient();
    return authClient;
  } catch (error) {
    console.error("Authentication failed:", error);
    return null;
  }
}

// Function to read data from the Google Sheet.
async function readData() {
  console.log('readData()');
  const auth = await getAuthClient();
  if (!auth) return;

  const sheets = google.sheets({ version: "v4", auth });

  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
    });
    const rows = res.data.values;
    if (rows && rows.length) {
      let existingData = {};
      for (let listing of rows) {
        console.log(listing?.filter(e=>`${e}`?.length || +e))
        if (
          (listing?.[0] !== "Mls Number" && listing?.[1] !== "Our Order") &&
          listing?.filter(e=>`${e}`?.length || +e)?.length > 10
        ) {
          existingData[listing[0]]={};
          for (let i = 0; i < HEADERS.length; i++) {
            existingData[listing[0]][HEADERS[i].label] = listing?.[i] ?? HEADERS[i].default;
          }
        }
      }
      console.log({existingData});
      return existingData;
    } else {
      console.log("No data found to read from CSV");
    }
  } catch (err) {
    console.error("The API returned an error:", err);
  }
}

// Function to write data to the Google Sheet.
async function writeData(values) {
  console.log("writeData()");
  const auth = await getAuthClient();
  if (!auth) return;

  const sheets = google.sheets({ version: "v4", auth });

  try {
    const res = await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
      valueInputOption: "USER_ENTERED", // Raw or USER_ENTERED
      resource: {values},
    });
    console.log("\n--- Writing Data to Google Sheet ---");
    console.log(`${values?.length||'n/a'} rows updated.`);
  } catch (err) {
    console.error("The API returned an error:", err);
  }
}

// Write to updateLog sheet to inform user of update
async function writeLog() {
 console.log("writeLog()");
 const now = new Date();
  const formattedDateTime = now.toLocaleString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true // Use 12-hour clock format; set to false for 24-hour clock
  });

  const auth = await getAuthClient();
  if (!auth) return;

  const sheets = google.sheets({ version: "v4", auth });

  try {
    const res = await sheets.spreadsheets.values.append({
      spreadsheetId:SPREADSHEET_ID,
      range: LOG_RANGE,
      valueInputOption: "USER_ENTERED", // Raw or USER_ENTERED
      resource: {
        values: [[formattedDateTime]],
      },
    });
    console.log("\n--- Writing log Data to Google Sheet ---");
    console.log(`${resource?.values?.length||'n/a'} rows updated.`);
  } catch (err) {
    console.error("The API returned an error:", err);
  }
}


// Determine count of days on Realtor.ca (returns a string)
function DayOnRealtorCa(ticksValue) {
  console.log('DayOnRealtorCa()');
  try {
    const ticks = BigInt(ticksValue);
    const unixEpochTicks = 621355968000000000n;
    const ticksPerSecond = 10000000n;
    const msPerDay = 1000 * 60 * 60 * 24;

    const unixTimeInSeconds = (ticks - unixEpochTicks) / ticksPerSecond;
    const milliseconds = Number(unixTimeInSeconds) * 1000;
    const targetDate = new Date(milliseconds);
    const now = new Date();

    const timeDifference = now.getTime() - targetDate.getTime();
    const daysDifference = Math.floor(timeDifference / msPerDay);

    return `${daysDifference}`;
  } catch (e) {
    return "Invalid input";
  }
}

// Delay function to be used when scrapin
function delay(ms) {
  console.log(`delay(${ms})`);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Function to launch and return the browser instance
async function launchBrowser() {
  console.log("launchBrowser()");
  try {
    const browser = await puppeteer.launch({
      headless: false,
      args: ["--no-sandbox"],    
      //executablePath: '/usr/bin/google-chrome' // Path for Ubuntu/Linux
    });
    console.log("Browser launched!");

    return browser;
  } catch (e) {
    console.log("Could not launch browser");
    throw e;
  }
}

// Log into Realtor.ca and fetch a valid cookie after navigating the listings page
async function getFreshCookies(browser) {
    console.log('getFreshCookies()');

    let page = await browser.newPage();
    await page.goto( "https://www.realtor.ca", { waitUntil: "networkidle0" });
    await delay(1000);
    await page.waitForSelector('#lnkProfileMenuSignin')
    await page.click('#lnkProfileMenuSignin');

    await delay(2000);
    await page.waitForSelector('#signInWithEmail')
    await page.click('#signInWithEmail');

    await page.waitForSelector('#signInEmailTxt')
    await page.type('#signInEmailTxt', USER_EMAIL)


    await page.waitForSelector('#signInPasswordTxt')
    await page.type('#signInPasswordTxt', USER_PASSWORD)

    await page.waitForSelector('#btnSignIn')
    await page.click('#btnSignIn');

    await delay(1500);
    await page.click('#TOUdismissBtn');

    await delay(2500);

    await page.goto( "https://www.realtor.ca/map#ZoomLevel=15&Center=49.191371%2C-122.832492&LatitudeMax=49.19621&LongitudeMax=-122.80382&LatitudeMin=49.18653&LongitudeMin=-122.86116&Sort=6-D&PropertyTypeGroupID=1&TransactionTypeId=2&PropertySearchTypeId=0&PriceMax=650000&BedRange=2-0&SQFTRange=850-0&BuildingAgeMin=1990&Currency=CAD",);

    await delay(5000);
    let pos = 500;
    await page.mouse.move(pos, pos);
    await page.mouse.down();
    await page.mouse.move(pos+5, pos+5, { steps: 20 }); // Smooth movement
    await page.mouse.up();

    await delay(5000);

    const cookies = await page.cookies( 'https://www.realtor.ca/map#ZoomLevel=15&Center=49.191371%2C-122.832492&LatitudeMax=49.19621&LongitudeMax=-122.80382&LatitudeMin=49.18653&LongitudeMin=-122.86116&Sort=6-D&PropertyTypeGroupID=1&TransactionTypeId=2&PropertySearchTypeId=0&PriceMax=650000&BedRange=2-0&SQFTRange=850-0&BuildingAgeMin=1990&Currency=CAD');

    await delay(2500);
  
    FRESH_COOKIE = cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
    if (page) {
      await page.close();
  }

    await delay(2500);
}

// Extract additional data from the listing details page; age, maintanence and annual property taxes 
async function extractAdditionalData(browser, url) {
  console.log('extractAdditionalData()');

  let page;
  try {
    // Open a new page (tab).
    page = await browser.newPage();
    await delay(1000);

    // Navigate to the target URL.
    await page.goto(url, { waitUntil: "networkidle0" });
    await delay(1000);

    const extractedData = await page.evaluate((HEADERS) => {

      const getCol=(colLabel)=>{
        let col = HEADERS.find(({label})=>label===colLabel);
        col.index= HEADERS.findIndex(({label})=>label===colLabel);
        return col; 
      }    

      const ageOfBuilding = document.querySelector(
        "#propertyDetailsSectionContentSubCon_AgeOfBuilding",
      );
      const maintanenceFees = document.querySelector(
        "#propertyDetailsSectionVal_MonthlyMaintenanceFees",
      );
      const annualPropertyTaxes = document.querySelector(
        "#propertyDetailsSectionContentSubCon_AnnualPropertyTaxes",
      );
      const pets = document.querySelector(
        "#propertyDetailsSectionVal_CommunityFeatures",
      );

      return {
        [getCol('Age Of Building').label]: ageOfBuilding
          ? ageOfBuilding.textContent
              .trim()
              .replace(/\s+/g, " ")
              .replace("Age Of Building ", "")
              .replace(" Years", "")
              .replace(" Year", "")
          : getCol('Age Of Building').default,
        [getCol('Maintanence Fees').label]: maintanenceFees
          ? maintanenceFees.textContent
              .trim()
              .replace(/\s+/g, " ")
              .replace("Maintenance Fees ", "")
              .replace(/[\(\)\s+[A-z]/g, "")
          : getCol('Maintanence Fees').default,
        [getCol('Annual Property Taxes').label]: annualPropertyTaxes
          ? annualPropertyTaxes.textContent
              .trim()
              .replace(/\s+/g, " ")
              .replace("Annual Property Taxes ", "")
              .replace("(CAD)", "")
          : getCol('Annual Property Taxes').default,
        [getCol('Pets').label]: pets
          ? pets.textContent
              .trim()
              .replace(/\s+/g, " ")
              .replace("Community Features ", "")
              .replace(",", "\n")
          : getCol('Pets').default,
      };
    }, HEADERS);

    return extractedData;
  } catch (error) {
    console.log("An error occurred:", error);
    // Re-throw the error so the main function can handle it
    throw error;
  } finally {
    if (page) {
      await page.close();
    }
  }
}

// Example usage
async function main() {
  console.log('main()');

  try {
    let existingCsvData = await readData();
    let browser = await launchBrowser();
    await getFreshCookies(browser);
    let newCsvData = await fetchRealtorCaData();
    let nextGoogleData = [];

    console.log({existingCsvData, newCsvData});

    const today = new Date();
    const formattedDate = today.toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });

    for (let listing of Object.values(newCsvData)) {
      let url = "https://www.realtor.ca" + listing["RelativeDetailsURL"];
      let additionalData = await extractAdditionalData(browser, url);

      if (
        Object.values(listing ?? {}).length &&
        Object.values(existingCsvData?.[listing?.["MlsNumber"]] || {}).length
      ) {
        let diff = {};
        if (
          listing?.["PublicRemarks"]?.trim() !==
          existingCsvData[listing?.["MlsNumber"]]?.[HEADERS[6]]?.trim()
        ) {
          diff[HEADERS[6]] = {
            old: existingCsvData[listing?.["MlsNumber"]]?.[HEADERS[6]],
            new: listing?.["PublicRemarks"],
          };
        }

        if (
          listing?.["OpenHouse"]
            ?.map(({ FormattedDateTime }) => `🏠${FormattedDateTime}`)
            .join("\n") !==
          existingCsvData[listing?.["MlsNumber"]]?.[HEADERS[7]]?.trim()
        ) {
          diff[HEADERS[5]] = {
            old: existingCsvData[listing?.["MlsNumber"]]?.[HEADERS[7]],
            new: listing?.["OpenHouse"]
              ?.map(({ FormattedDateTime }) => `🏠${FormattedDateTime}`)
              .join("\n"),
          };
        }

        if (Object.values(diff).length) {
          existingCsvData[HEADERS[19]] +=
            `\n///\n[${formattedDate}]` + JSON.stringify(diff);
        }
      }

      //let additionalData = {};
      existingCsvData[listing?.["MlsNumber"]] = {
        ...(existingCsvData?.[listing?.["MlsNumber"]] || {}),

        [getCol('Mls Number').label]: listing?.["MlsNumber"] || existingCsvData?.[listing?.["MlsNumber"]] || '',
        [getCol('Listing/Photo').label]: `=HYPERLINK("${url}", IMAGE("${listing?.["Property"]?.["Photo"]?.[0]?.["HighResPath"] ?? "??"}", 4, 150, 150))` || existingCsvData?.["Listing/Photo"] || '',
        [getCol('Address').label]: `=HYPERLINK("https://maps.google.com/?q=${listing?.["Property"]?.["Address"]?.["AddressText"] ?? "??"}", "📍${(listing?.["Property"]?.["Address"]?.["AddressText"] ?? "??").replace("|", "\n").replace("British Columbia", "British Columbia\n")}")` ||existingCsvData?.[listing?.["Address"]]||'',
        [getCol('Details').label]: listing?.["PublicRemarks"]|| existingCsvData?.["Details"],
        [getCol('Open House').label]: listing?.["OpenHouse"]
          ? listing?.["OpenHouse"]
              ?.map(({ FormattedDateTime }) => `🏠${FormattedDateTime}`)
              .join("\n")
          :  (existingCsvData?.["Open House"]||''),
        [getCol('Bedrooms').label]: listing?.["Building"]?.["Bedrooms"] || existingCsvData?.["Building"]||'',
        [getCol('Bathrooms').label]: listing?.["Building"]?.["BathroomTotal"] || existingCsvData?.["Bathrooms"]||'',
        [getCol('Square feet').label]:
          listing?.["Building"]?.["SizeInterior"]?.replace(" sqft", "") || existingCsvData?.["Square feet"]||'',
        [getCol('Price').label]: listing?.["Property"]?.["Price"] || existingCsvData?.["Price"]||'',
        [getCol('Parking').label]: `Parking Type: ${listing?.["Property"]?.["ParkingType"] ?? "??"}\nParking Spaces: ${listing?.["Property"]?.["ParkingSpaceTotal"] ?? "??"}`,
        [getCol('Ammenities').label]: (listing?.["Building"]?.["Ammenities"] || existingCsvData?.["Ammenities"]||'')
          .replace(/,\s+/g, "\n")
          .trim(),
        url,
        [getCol('Day On Realtorca').label]: DayOnRealtorCa(listing?.["InsertedDateUTC"] ?? 0)??'0',
        ...additionalData, // ageOfBulding, maintanenceFees, annulafpropertyTaxes, pets
      };
      console.log(existingCsvData[listing?.["MlsNumber"]]);
    }

    console.log("Preparing to write....");

    nextGoogleData.push(HEADERS.map(({label})=>label));
    for (let r of Object.values(existingCsvData)) {
        let nextRow =[];
        for (let i = 0; i < HEADERS.length; i++) {
          nextRow.push(r?.[HEADERS[i].label]?.length? r?.[HEADERS[i].label]: HEADERS[i].default);
        }
      nextGoogleData.push(nextRow);
    }

    // Call the write function to append new data.
    await writeData(nextGoogleData);
    await writeLog();
    if (browser) {
      await browser.close();
    }
    // Read the data again to see the new appended values.
    // await readData();
  } catch (e) {
    console.log("Error occurred!");
    console.log(e);
    process.exit();
  }
}
main();
