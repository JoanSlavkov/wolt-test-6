const express = require('express');
const path = require('path');
const cors = require('cors');
const puppeteer = require('puppeteer');
const puppeteerExtra = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

puppeteerExtra.use(StealthPlugin());

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname)));

app.post('/scrape', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.json({ error: 'URL is required' });

  try {
    const browser = await puppeteerExtra.launch({
      headless: true,
      executablePath: puppeteer.executablePath(), // bundled Chromium
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-accelerated-2d-canvas'
      ]
    });

    const page = await browser.newPage();

    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
    );
    await page.setViewport({ width: 1366, height: 768 });

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

    // Wait for JS-rendered content
    await page.waitForTimeout(8000);

    // Scroll for lazy loading
    await page.evaluate(async () => {
      await new Promise(resolve => {
        let totalHeight = 0;
        const distance = 300;
        const timer = setInterval(() => {
          window.scrollBy(0, distance);
          totalHeight += distance;
          if (totalHeight >= document.body.scrollHeight) {
            clearInterval(timer);
            resolve();
          }
        }, 150);
      });
    });

    const images = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.map(i => i.src).filter(src => src && src.startsWith('http'));
    });

    await browser.close();

    if (!images.length) {
      return res.json({ error: 'No images found — site may load them dynamically.' });
    }

    res.json({ images });
  } catch (err) {
    console.error('Scrape error:', err);
    res.json({ error: 'Failed to scrape the menu.' });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));

