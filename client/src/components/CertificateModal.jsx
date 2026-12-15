import { Award, Download, Printer, X } from 'lucide-react';
import { formatEventDate } from '../api';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function CertificateModal({ certificate, onClose }) {
  if (!certificate) return null;

  function handlePrint() {
    const win = window.open('', '_blank', 'width=900,height=650');
    if (!win) {
      window.print();
      return;
    }

    const participantName = escapeHtml(certificate.participant_name);
    const ktuId = certificate.ktu_id ? escapeHtml(certificate.ktu_id) : '';
    const teamName = certificate.team_name ? escapeHtml(certificate.team_name) : '';
    const eventTitle = escapeHtml(certificate.event_title);
    const venue = escapeHtml(certificate.venue);
    const eventDate = escapeHtml(formatEventDate(certificate.event_date));
    const organizerName = escapeHtml(certificate.organizer_name || 'EventHub Organizer');
    const issuedDate = escapeHtml(formatEventDate(certificate.issued_at));
    const certCode = escapeHtml(certificate.certificate_code);

    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Certificate - ${eventTitle}</title>
    <style>
      body { font-family: Georgia, serif; background: #f8fafc; margin: 0; padding: 32px; color: #0f172a; }
      .cert { max-width: 820px; margin: 0 auto; background: #fff; border: 10px double #4f46e5; padding: 48px; text-align: center; box-sizing: border-box; }
      .brand { font-family: system-ui, sans-serif; font-size: 13px; letter-spacing: 3px; text-transform: uppercase; color: #4f46e5; font-weight: 700; }
      h1 { font-size: 36px; margin: 14px 0 8px; letter-spacing: 1px; }
      .sub { font-size: 15px; color: #475569; margin: 0 0 28px; }
      .name { font-size: 32px; font-weight: 700; color: #1e1b4b; border-bottom: 2px solid #cbd5e1; display: inline-block; padding: 0 24px 6px; margin: 8px 0; }
      .meta { font-family: system-ui, sans-serif; font-size: 13px; color: #475569; margin-bottom: 24px; }
      .event { font-size: 22px; font-weight: 700; color: #4f46e5; margin: 10px 0 6px; }
      .details { font-family: system-ui, sans-serif; font-size: 14px; color: #334155; margin-bottom: 36px; }
      .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-family: system-ui, sans-serif; font-size: 12px; color: #475569; }
      .sig { text-align: left; }
      .sig strong { display: block; font-size: 14px; color: #0f172a; }
      .code { text-align: right; font-family: monospace; }
      @media print { body { background: #fff; padding: 0; } .cert { border-width: 8px; } }
    </style>
  </head>
  <body>
    <div class="cert">
      <div class="brand">EventHub • Official Certificate</div>
      <h1>Certificate of Participation</h1>
      <p class="sub">This is proudly presented to</p>
      <div class="name">${participantName}</div>
      <div class="meta">
        ${ktuId ? `Student ID: ${ktuId}` : ''}
        ${ktuId && teamName ? ' &bull; ' : ''}
        ${teamName ? `Team: ${teamName}` : ''}
      </div>
      <p class="sub" style="margin-bottom: 6px;">for actively attending and participating in</p>
      <div class="event">${eventTitle}</div>
      <div class="details">Held at ${venue} on ${eventDate}</div>
      <div class="footer">
        <div class="sig">
          <strong>${organizerName}</strong>
          <span>Event Organizer</span>
        </div>
        <div class="code">
          <div>Certificate ID: ${certCode}</div>
          <div>Issued: ${issuedDate}</div>
        </div>
      </div>
    </div>
    <script>window.onload = function() { window.print(); };</script>
  </body>
</html>`);
    win.document.close();
  }

  function handleDownloadPng() {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background & decorative borders
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 14;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    ctx.lineWidth = 3;
    ctx.strokeRect(58, 58, canvas.width - 116, canvas.height - 116);

    ctx.textAlign = 'center';

    ctx.fillStyle = '#4f46e5';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('EVENTHUB  •  VERIFIED ATTENDANCE', 800, 145);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('Certificate of Participation', 800, 240);

    ctx.fillStyle = '#475569';
    ctx.font = '26px Georgia, serif';
    ctx.fillText('This is proudly presented to', 800, 325);

    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText(certificate.participant_name || '', 800, 420);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(460, 445);
    ctx.lineTo(1140, 445);
    ctx.stroke();

    const meta = [
      certificate.ktu_id ? `ID: ${certificate.ktu_id}` : null,
      certificate.team_name ? `Team: ${certificate.team_name}` : null,
    ]
      .filter(Boolean)
      .join('   •   ');
    if (meta) {
      ctx.fillStyle = '#64748b';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText(meta, 800, 490);
    }

    ctx.fillStyle = '#475569';
    ctx.font = '26px Georgia, serif';
    ctx.fillText('for attending and participating in', 800, 585);

    ctx.fillStyle = '#4f46e5';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText(certificate.event_title || '', 800, 655);

    ctx.fillStyle = '#334155';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(
      `${certificate.venue || ''}  •  ${formatEventDate(certificate.event_date)}`,
      800,
      710
    );

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 860);
    ctx.lineTo(1480, 860);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(certificate.organizer_name || 'Event Organizer', 130, 920);
    ctx.fillStyle = '#64748b';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Event Organizer', 130, 954);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(certificate.certificate_code || '', 1470, 920);
    ctx.fillStyle = '#64748b';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Issued ${formatEventDate(certificate.issued_at)}`, 1470, 954);

    const link = document.createElement('a');
    link.download = `certificate-${certificate.certificate_code || 'event'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <Award className="h-5 w-5" />
            <h2 className="text-base font-semibold">Event Certificate</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border-4 border-double border-indigo-500 bg-gradient-to-br from-white via-indigo-50/40 to-amber-50/30 p-8 text-center dark:border-indigo-400 dark:from-slate-950 dark:via-indigo-950/20 dark:to-slate-950">
          <p className="text-xs font-bold tracking-[0.2em] text-indigo-600 uppercase dark:text-indigo-400">
            EventHub • Verified Attendance
          </p>
          <h3 className="mt-2 font-serif text-3xl font-bold text-slate-900 dark:text-slate-100">
            Certificate of Participation
          </h3>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            This is proudly presented to
          </p>

          <p className="mt-2 inline-block border-b-2 border-slate-300 px-6 pb-1 font-serif text-2xl font-bold text-indigo-950 dark:border-slate-700 dark:text-white">
            {certificate.participant_name}
          </p>

          {(certificate.ktu_id || certificate.team_name) && (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {[
                certificate.ktu_id ? `ID: ${certificate.ktu_id}` : null,
                certificate.team_name ? `Team: ${certificate.team_name}` : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}

          <p className="mt-5 text-sm text-slate-600 dark:text-slate-300">
            for attending and participating in
          </p>
          <p className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
            {certificate.event_title}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {certificate.venue} • {formatEventDate(certificate.event_date)}
          </p>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-4 text-xs text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
            <div className="text-center sm:text-left">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {certificate.organizer_name || 'Event Organizer'}
              </p>
              <p>Organizer</p>
            </div>
            <div className="text-center font-mono sm:text-right">
              <p>{certificate.certificate_code}</p>
              <p>Issued {formatEventDate(certificate.issued_at)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
