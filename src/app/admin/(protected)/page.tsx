import Link from 'next/link';
export default function AdminPage() {
  return <main><h1>Your photo archive</h1><p>Choose the Country and Destination once for each batch, then review its classifications.</p>
    <p><Link className="button-link" href="/admin/photos/import">Import Lightroom JPEGs</Link></p>
    <p><Link href="/admin/photos">Manage photos</Link> · <Link href="/admin/hotels">Manage Hotels</Link></p>
    <p><Link href="/trips">Browse the historical Trip archive</Link></p>
  </main>;
}
