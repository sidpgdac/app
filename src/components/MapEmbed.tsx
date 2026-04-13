'use client';

interface MapEmbedProps {
  latitude: string;
  longitude: string;
  label?: string;
}

export default function MapEmbed({ latitude, longitude, label }: MapEmbedProps) {
  const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
  const embedUrl = `https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;

  return (
    <div className="rounded-lg overflow-hidden border border-gray-200">
      <iframe
        src={embedUrl}
        width="100%"
        height="250"
        style={{ border: 0 }}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        title={label ?? 'Location Map'}
      />
      <div className="bg-gray-50 px-3 py-2 flex justify-between items-center text-sm">
        <span className="text-gray-500">
          {latitude}, {longitude}
        </span>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline font-medium"
        >
          Open in Maps →
        </a>
      </div>
    </div>
  );
}
