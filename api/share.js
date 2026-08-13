export default function handler(req, res) {
  // Extract the generated image URL and title from query parameters
  const { img, title } = req.query;

  // Fallback to a default image if none is provided
  const imageUrl = img || 'https://hhgoa.com/default-preview.png';
  const builderTitle = title ? decodeURIComponent(title) : 'Builder';

  // Return a simple HTML document populated with Open Graph (OG) meta tags.
  // When Twitter/Discord scrapes this URL, it will read these tags and render the image card.
  // For actual users clicking the link, it instantly redirects to the main app using JS.
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      
      <!-- Primary Meta Tags -->
      <title>HH Goa 2026 - ${builderTitle} Pass</title>
      <meta name="title" content="HH Goa 2026 - ${builderTitle} Pass">
      <meta name="description" content="I'm locking in as a ${builderTitle} at Hacker House Goa 2026! #FrameInGoa">

      <!-- Open Graph / Facebook / Discord -->
      <meta property="og:type" content="website">
      <meta property="og:url" content="https://hhgoa.com/">
      <meta property="og:title" content="HH Goa 2026 - ${builderTitle} Pass">
      <meta property="og:description" content="I'm locking in as a ${builderTitle} at Hacker House Goa 2026! #FrameInGoa">
      <meta property="og:image" content="${imageUrl}">
      <meta property="og:image:width" content="1080">
      <meta property="og:image:height" content="1350">

      <!-- Twitter -->
      <meta property="twitter:card" content="summary_large_image">
      <meta property="twitter:url" content="https://hhgoa.com/">
      <meta property="twitter:title" content="HH Goa 2026 - ${builderTitle} Pass">
      <meta property="twitter:description" content="I'm locking in as a ${builderTitle} at Hacker House Goa 2026! #FrameInGoa">
      <meta property="twitter:image" content="${imageUrl}">

      <script>
        // Instantly redirect actual human visitors to the main application
        window.location.href = '/';
      </script>
    </head>
    <body style="background: #0c5c36; color: #F5F0E6; font-family: monospace; display: flex; justify-content: center; align-items: center; height: 100vh;">
      <p>Redirecting to HH Goa Builder Pass Generator...</p>
    </body>
    </html>
  `);
}
