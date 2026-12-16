const MAINTENANCE_IMAGE_SRC = '/assets/aistudio/KOU__7__e65a4244.png';
const MAINTENANCE_CONTACT_URL = 'https://form.run/@kou-g8t43j6TvS3W4Hqb7JtP';

export function MaintenanceView() {
  return (
    <main
      aria-label="メンテナンスのお知らせ"
      className="min-h-screen w-full bg-white text-[#161614] flex flex-col items-center justify-center px-3 py-6 sm:px-6 sm:py-10"
    >
      <div className="relative w-full max-w-5xl aspect-video select-none">
        <img
          src={MAINTENANCE_IMAGE_SRC}
          alt="ただいまメンテナンスのため、サイトを一時停止しております。ご不便をおかけして申し訳ございません。お急ぎのご用件はこちらまでご連絡ください。"
          className="w-full h-full object-contain block pointer-events-none"
        />

        {/* Clickable hotspot directly over the blue「こちら」text */}
        <a
          href={MAINTENANCE_CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="こちら（お問い合わせフォーム）を新しいタブで開く"
          title="お問い合わせフォームを開く"
          className="absolute left-[43.8%] top-[41.4%] w-[8.4%] h-[5.8%] rounded-sm transition-colors hover:bg-[#1E40AF]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] cursor-pointer"
        />
      </div>
    </main>
  );
}
