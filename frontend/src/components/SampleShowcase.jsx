import {assetUrl} from '../api.js';

const samples = [
  {title: 'Camera', image: '/assets/products/digital-camera-kit.jpg', alt: 'Sample photo of a camera kit'},
  {title: 'Desktop computer', image: '/assets/products/desktop-computer.jpg', alt: 'Sample photo of a desktop computer'},
  {title: 'Gaming', image: '/assets/products/cyberpunk-2077.jpg', alt: 'Sample photo of a video game case'},
  {title: 'Home interior', image: '/assets/products/family-apartment.jpg', alt: 'Sample photo of a home interior'},
  {title: 'Smartphone', image: '/assets/products/iphone-13.jpg', alt: 'Sample photo of a smartphone'},
  {title: 'Game console', image: '/assets/products/playstation-5.jpg', alt: 'Sample photo of a game console'},
  {title: 'Clothing', image: '/assets/products/printed-t-shirt.jpg', alt: 'Sample photo of a T-shirt'},
  {title: 'Dining furniture', image: '/assets/products/dining-set.jpg', alt: 'Sample photo of a dining set'},
  {title: 'Television', image: '/assets/products/smart-tv.jpg', alt: 'Sample photo of a television'},
];

export default function SampleShowcase() {
  return (
    <section className="sample-showcase" aria-labelledby="sample-showcase-title">
      <div className="sample-showcase-heading">
        <div>
          <span>Examples only · Not for sale</span>
          <h2 id="sample-showcase-title">Sample product photos</h2>
        </div>
        <p>These images are for display only. They are not active listings and cannot be purchased.</p>
      </div>
      <div className="sample-showcase-grid">
        {samples.map(sample => (
          <article className="sample-showcase-card" key={sample.title}>
            <img src={assetUrl(sample.image)} alt={sample.alt} loading="lazy"/>
            <div>
              <h3>{sample.title}</h3>
              <span>Sample · Not for sale</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
