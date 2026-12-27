import { Localized as L } from "./localization";
import styles from "./package-guide.module.css";

import {plans} from "../lib/iap-package-guide";
const money=(n:number)=>n.toLocaleString("vi-VN")+"đ";
export function PackageGuide(){
 return <div id="packages" className={styles.guide}>
  <p><L vi="Học phí tham khảo cho Artchitect, PianoHouse và Little Piner Sáng tạo khi thanh toán một lần." en="Indicative upfront tuition for Artchitect, PianoHouse and Little Piner Creative."/></p>
  <div className={styles.grid}>{plans.map(p=><article key={p.name} data-plan={p.sessions} className={styles.card}>
   <small>{p.sessions===48?<L vi="PINO GỢI Ý" en="PINO RECOMMENDS"/>:<L vi={p.weeks+" tuần học"} en={p.weeks+" teaching weeks"}/>}</small>
   <h3>{p.name}</h3><b>{money(p.fees[0])}</b>
   <p><L vi={p.sessions+" buổi · "+p.weeks+" tuần học"} en={p.sessions+" sessions · "+p.weeks+" teaching weeks"}/></p>
   <p><L vi={p.vi} en={p.en}/></p>
   <a href="#register" data-registration-plan={p.sessions}><L vi="Chọn để tư vấn" en="Explore options"/> →</a>
  </article>)}</div>
  <h3><L vi="Con muốn khám phá điều gì?" en="What would your child like to explore?"/></h3>
  <p><b>Artchitect</b> · <L vi="Mỗi khóa gồm 12 buổi theo chương trình và 12 buổi tự chọn. Duo và Full Year dành cho Track, với Journey cần xác nhận riêng. Full Year dự kiến có một bộ họa cụ mỗi khóa." en="Each course has 12 core and 12 elective sessions. Duo and Full Year are designed for Tracks. Check Journey availability separately. Full Year includes a proposed art kit per course."/></p>
  <p><b>PianoHouse</b> · <L vi="Sau nền tảng chung, con có thể chọn đệm hát, nhạc nhẹ hoặc cổ điển. Full Year dự kiến cho phép chọn giá ưu đãi bên trên hoặc trả một lần 15.600.000đ kèm đàn PINO E1. Không cộng hai ưu đãi." en="After foundation, explore accompaniment, popular piano or classical music. Proposed Full Year options are the discounted tuition above or a single 15.600.000đ payment with a PINO E1 piano. Choose one."/></p>
  <p><b>Little Piner</b> · <L vi="Sáng tạo gồm 90 phút mỹ thuật mỗi lượt. Duo dự kiến tặng 12 phần piano, Full Year tặng 48 phần, mỗi phần 30 phút ghép vào buổi học. Tập trung gồm 90 phút mỹ thuật và 30 phút piano mỗi lượt. Duo dự kiến có voucher giảm 50% giá đàn E1, Full Year tặng đàn E1." en="Creative includes 90 minutes of art per visit. Duo and Full Year propose 12 or 48 attached 30-minute piano blocks respectively. Focus includes 90 minutes of art plus 30 of piano each visit, with a proposed 50% E1 voucher for Duo or an E1 piano for Full Year."/></p>
  <details><summary><L vi="So sánh tổng học phí và số đợt đóng" en="Compare total tuition by payment schedule"/></summary>
   <p><L vi="Mỗi dòng là tổng học phí, trước giảm gia đình. Các đợt cách nhau 30 ngày." en="Each row shows total tuition before family savings. Payments are 30 days apart."/></p>
   <table><thead><tr><th><L vi="Gói · số đợt" en="Plan · payments"/></th><th><L vi="Giá chuẩn" en="Standard"/></th><th>LP <L vi="Tập trung" en="Focus"/></th></tr></thead>
   <tbody>{plans.flatMap(p=>p.fees.map((v,i)=><tr key={p.name+i}><td>{p.name} · {[1,2,4][i]}</td><td>{money(v)}</td><td>{money(p.plus[i])}</td></tr>))}</tbody></table>
   <p><L vi="Duo giảm 8% hoặc 5% khi đóng 1 hoặc 2 đợt. Full Year giảm 12%, 8% hoặc 5% theo 1, 2 hoặc 4 đợt. Với Tập trung, giảm gói chỉ tính trên phần mỹ thuật." en="Duo saves 8% or 5% for one or two payments. Full Year saves 12%, 8% or 5% for one, two or four payments. Focus plan discounts apply to art only."/></p>
   <p><L vi="Single có thể giảm 5% khi đủ điều kiện tái tục sớm trong tuần cuối, không cộng với combo. Ưu đãi gia đình tính trên giá sau giảm gói, 3% cho hai học viên hoặc 5% cho ba học viên." en="Eligible final-week Single renewals save 5%, separate from bundles. Family savings apply after plan discounts, 3% for two learners or 5% for three."/></p>
  </details>
  <p><L vi="AC và PH ưu tiên giáo viên đồng hành từ Duo. PINO cần xác nhận lịch, giáo viên, mức ưu đãi và điều kiện nhận quà trước khi gia đình đăng ký." en="AC and PH prioritize teacher continuity from Duo. Confirm schedules, teachers, discounts and gift terms before enrolling."/></p>
  <p><a href="/open-studio">Open Studio</a> · <L vi="Đang chuẩn bị 2 buổi miễn phí mỗi tháng tại PINO, tự chọn mọi chương trình trong hai buổi này. Chưa mở đăng ký gói." en="In development. Two free visits per month at PINO across all programs. This offer is not open for enrollment."/></p>
 </div>
}
