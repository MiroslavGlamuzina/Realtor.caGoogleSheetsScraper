# 🏡 Realtor.ca Property Tracker

A Node.js script that automatically scrapes real-time property listings from **Realtor.ca** based on specific filtering criteria and saves the data into a **Google Sheet** for easy tracking and analysis.

---

## ✨ Features

* **Automated Data Scraping:** Connects to Realtor.ca to fetch current property listings within a defined geographical area and with specific property filters (price, bedrooms, square footage, age).
* **Google Sheets Integration:** Reads existing tracking data and updates it with fresh information.
* **Diff/Change Tracking:** Flags changes in property details (like public remarks or open house times) in your spreadsheet.
* **Detailed Property Data:** Gathers essential information including price, square footage, maintenance fees, property taxes, open house times, and more.
* **Login & Session Management:** Uses Puppeteer to log into your Realtor.ca account to ensure full access to listing data.

---

## 🛠️ Setup and Installation

### 1. Prerequisites

You'll need **Node.js** and **npm** installed.

### 2. Install Dependencies

In your project directory, run:

```bash
npm install googleapis puppeteer path
# You may need to save these to your package.json
# npm install --save googleapis puppeteer path
```

### 3. Google Sheets API Setup

This script uses a **Google Service Account** to read and write data to your spreadsheet without needing manual login every time.

1.  **Enable the API:** Go to the Google Cloud Console and enable the **Google Sheets API** for your project.
2.  **Create a Service Account:**
    * Navigate to **APIs & Services** > **Credentials**.
    * Click **Create Credentials** > **Service account**.
    * Create the account, grant it a role (e.g., "Project" > "Editor" for simplicity, or a more restricted "Google Sheets API Editor" if available).
3.  **Download the Key:** After creating the service account, click on it, go to the **Keys** tab, and click **Add Key** > **Create new key**. Choose **JSON** and download the file.
4.  **Save the Key:** Rename the downloaded JSON file to `credentials.json` and place it in your project's root directory.

### 4. Configure the Google Sheet

1.  **Create a New Google Sheet** or use an existing one.
2.  **Share the Sheet:** Share your Google Sheet with the **email address** of the Service Account you just created (it's in your `credentials.json` file). You must grant it **Editor** permissions.
3.  **Get the Spreadsheet ID:** The ID is the long string of characters in the sheet's URL:
    `https://docs.google.com/spreadsheets/d/**YOUR_SPREADSHEET_ID**/edit`

---

## ⚙️ Configuration

Open your main code file and adjust the constants under the "The following variables must be set" section.

| Variable                                      | Description                                                              |
| :-------------------------------------------- | :----------------------------------------------------------------------- |
| `USER_EMAIL` / `USER_PASSWORD`                | Your Realtor.ca login credentials (required for full access).            |
| `FETCH_COUNT`                                 | The maximum number of listings to fetch (currently set to `400`).        |
| `FETCH_MAX_PRICE`, `FETCH_MIN_SQUARE_FEET`, etc. | Your **property filter** criteria for the search query.                  |
| `FETCH_LATITUDE_MAX`, `FETCH_LONGITUDE_MIN`, etc. | Defines the **geographical area** of your search.                        |
| `SPREADSHEET_ID`                              | The ID you copied from your Google Sheet URL.                            |

---

## ▶️ How to Run

You can run the script directly from your terminal:

```bash
node your_script_name.js
```

The script will first attempt to read existing data from your Google Sheet, then fetch the new listings, compare for differences, update your sheet, and finally log the update time.
