import { ArrowLeft } from 'lucide-react'
import { useApp } from '../lib/store'
import { site } from '../lib/i18n'

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, lang, navigate } = useApp()
  const isPrivacy = kind === 'privacy'

  const en = isPrivacy
    ? [
        {
          h: 'What we collect',
          p: 'When you drop off a device we record your name, phone number and the device details so we can repair it and contact you. Nothing more.',
        },
        {
          h: 'What we publish',
          p: 'The public service tracker shows anonymized ticket IDs, broad categories, workflow stages, priority, progress and service dates. Names, contact information, device specifics, confidential project details and internal notes are kept private.',
        },
        {
          h: 'No customer accounts',
          p: 'Use your tracking ID to see a published service status. Private service details and customer updates require the access key issued separately for your ticket.',
        },
        {
          h: 'Storage and security',
          p: 'Staff records require a signed-in staff session. Private tracking keys are stored as hashes and only provide access to the relevant customer-facing record.',
        },
        {
          h: 'Removal',
          p: 'Ask us on WhatsApp and we will hide your job from the public queue immediately, keeping the workshop record intact.',
        },
      ]
    : [
        {
          h: 'Repair estimates',
          p: 'Quotes are issued after diagnosis and are valid for 14 days. We do not begin chargeable work until you approve the quote on WhatsApp or in store.',
        },
        {
          h: 'Warranty',
          p: 'Replaced parts carry the warranty printed on your invoice or certificate. Warranty does not cover liquid damage, physical impact or third-party tampering after handover.',
        },
        {
          h: 'Uncollected devices',
          p: 'Devices left more than 60 days after the ready-for-pickup update may be sold to recover storage and labour costs, after we attempt contact twice.',
        },
        {
          h: 'Data on your device',
          p: 'Back up anything important before handing a device over. We take care but cannot guarantee data recovery, and we do not image your files without asking.',
        },
        {
          h: 'Store orders',
          p: 'Prices shown in the store can change. An order is confirmed only when we reply on WhatsApp. Availability is not reserved until confirmed.',
        },
      ]

  const si = isPrivacy
    ? [
        { h: 'අප රැස් කරන දේ', p: 'උපාංගයක් භාරදෙන විට අලුත්වැඩියාව සහ සම්බන්ධ කරගැනීම සඳහා ඔබේ නම, දුරකථන අංකය සහ උපාංග විස්තර සටහන් කරගනිමු. ඊට වැඩි කිසිවක් නොවේ.' },
        { h: 'අප ප්‍රකාශ කරන දේ', p: 'පොදු සේවා ට්‍රැකර් එකේ පෙන්වන්නේ නිර්නාමික ටිකට් අංකය, වර්ගය, අදියර, ප්‍රමුඛතාව, ප්‍රගතිය සහ සේවා දින පමණි. නම්, දුරකථන අංක, උපාංග විස්තර සහ අභ්‍යන්තර සටහන් පුද්ගලිකයි.' },
        { h: 'පාරිභෝගික ගිණුම් නැත', p: 'පොදු තත්ත්වය බැලීමට ට්‍රැකින් අංකය භාවිත කරන්න. පුද්ගලික විස්තර බැලීමට ඔබේ ටිකට්පතට නිකුත් කළ ප්‍රවේශ යතුර අවශ්‍යයි.' },
        { h: 'ගබඩා කිරීම සහ ආරක්ෂාව', p: 'කාර්ය මණ්ඩල වාර්තාවලට ප්‍රවේශ වීමට පුරනය විය යුතුය. පුද්ගලික ප්‍රවේශ යතුරෙන් බැලිය හැක්කේ අදාළ පාරිභෝගික වාර්තාව පමණි.' },
        { h: 'ඉවත් කිරීම', p: 'WhatsApp හරහා ඉල්ලා සිටින්න, අපි ඔබේ වැඩ පොදු පෝලිමෙන් වහාම සඟවමු.' },
      ]
    : [
        { h: 'අලුත්වැඩියා ඇස්තමේන්තු', p: 'මිල ගණන් රෝග විනිශ්චයෙන් පසු නිකුත් වන අතර දින 14ක් වලංගු වේ. ඔබ අනුමත කරන තෙක් ගාස්තු අය කරන වැඩ ආරම්භ නොකෙරේ.' },
        { h: 'වගකීම', p: 'මාරු කළ කොටස් සඳහා ඉන්වොයිසයේ හෝ සහතිකයේ සඳහන් වගකීම බලපායි. දියර හානි, භෞතික බලපෑම් සහ තෙවන පාර්ශවීය වෙනස්කම් ඊට ඇතුළත් නොවේ.' },
        { h: 'නොගෙන යන උපාංග', p: 'ලබාගැනීමට සූදානම් බව දැනුම් දීමෙන් දින 60කට පසුවත් උපාංග නොගන්නේ නම්, දෙපාර්ශවයක් සම්බන්ධ කිරීමෙන් පසු ඒවා විකිණීමට සිදු විය හැක.' },
        { h: 'ඔබේ උපාංගයේ දත්ත', p: 'භාරදීමට පෙර වැදගත් දේ උපස්ථ කරගන්න. අප සැලකිලිමත් වුවත් දත්ත ගොඩනැගීම සහතික නොකෙරේ.' },
        { h: 'වෙළඳසැල් ඇණවුම්', p: 'වෙළඳසැලේ මිල ගණන් වෙනස් විය හැක. WhatsApp පිළිතුරක් ලැබුණු විට පමණක් ඇණවුම තහවුරු වේ.' },
      ]

  const sections = lang === 'si' ? si : en

  return (
    <div className="page-enter">
      <div className="relative overflow-hidden border-b border-line bg-white">
        <div className="pointer-events-none absolute inset-0 circuit circuit-fade opacity-60" aria-hidden="true" />
        <div className="wrap relative pb-8 pt-8 sm:pb-10 sm:pt-12">
          <button type="button" onClick={() => navigate('/')} className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-ink">
            <ArrowLeft size={13} />
            {t('legal.backHome')}
          </button>
          <h1 className="mt-3 text-[28px] sm:text-[36px]">{isPrivacy ? t('legal.privacyTitle') : t('legal.termsTitle')}</h1>
          <p className="mt-2 text-[12px] text-muted">
            {site.brand} ·{' '}
            <a href={site.mapUrl} target="_blank" rel="noopener noreferrer" className="hover:text-ink hover:underline">
              {lang === 'si' ? site.addressSi : site.addressEn}
            </a>
          </p>
        </div>
      </div>
      <div className="wrap py-8 sm:py-12">
        <div className="mx-auto max-w-[720px] space-y-5">
          {sections.map((section) => (
            <section key={section.h} className="rounded-[18px] border border-line bg-white p-5">
              <h2 className="text-[18px] sm:text-[15px]">{section.h}</h2>
              <p className="mt-1.5 text-[15px] leading-[1.7] text-slate-body sm:text-[13px]">{section.p}</p>
            </section>
          ))}
          <p className="pt-2 text-[11.5px] text-muted">
            {site.email} · <a href={`tel:${site.hotline.number}`} className="hover:text-ink hover:underline">{site.hotline.display}</a>
          </p>
        </div>
      </div>
    </div>
  )
}

export default LegalPage
