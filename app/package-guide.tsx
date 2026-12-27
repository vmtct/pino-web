import { Localized as L } from "./localization";
import styles from "./package-guide.module.css";
import { plans } from "../lib/iap-package-guide";

export function PackageGuide() {
  return <div id="packages" className={styles.guide}>
    <div className={styles.grid}>
      <article className={styles.card} data-plan="open-studio">
        <small><L vi="ĐANG CHUẨN BỊ" en="COMING SOON" /></small>
        <h3>Open Studio</h3>
        <p><L vi="Dự kiến 2 buổi miễn phí mỗi tháng tại PINO." en="Two free visits per month at PINO are planned." /></p>
        <p><L vi="Con có thể chọn bất kỳ chương trình nào trong hai buổi này. Gói chưa mở đăng ký." en="Explore any program across the two visits. Enrollment is not open yet." /></p>
        <a href="/open-studio"><L vi="Tìm hiểu Open Studio" en="Explore Open Studio" /> →</a>
      </article>
      {plans.map(p => <article key={p.name} data-plan={p.sessions} className={styles.card}>
        <small>{p.sessions === 48 ? <L vi="PINO GỢI Ý" en="PINO RECOMMENDS" /> : <L vi="MỘT KHÓA" en="ONE COURSE" />}</small>
        <h3>{p.name}</h3>
        <p><L vi={p.sessions+" buổi · "+p.weeks+" tuần học"} en={p.sessions+" sessions · "+p.weeks+" teaching weeks"} /></p>
        <p><L vi={p.vi} en={p.en} /></p>
        <a href="#register" data-registration-plan={p.sessions}><L vi="Chọn để tư vấn" en="Explore options" /> →</a>
      </article>)}
    </div>
    <p><L vi="Ba mẹ muốn biết học phí và lịch học? Chọn chương trình con thích để PINO tư vấn chi phí, quyền lợi và thời gian phù hợp." en="Interested in tuition and schedules? Choose a program to discuss fees, benefits and timing with PINO." /></p>
  </div>
}
