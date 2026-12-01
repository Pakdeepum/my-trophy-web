# แผน phase ถัดไป: ฝั่งลูกค้า (shop) + ฝั่ง admin

> สถานะ: **แผนร่าง ยังไม่เริ่มทำ** (2026-11-28)
> ทุกอย่างในไฟล์นี้ยังไม่ลงมือทำ ต้องตอบคำถามที่ยังเปิดอยู่และยืนยันลำดับ phase ก่อน
> แผน backend ก่อน go-live อยู่ที่ `MyTrophyService/docs/scaling-plan.md` section 4 ซึ่งปรับให้เข้ากับแผนนี้แล้ว (section 4.18 สรุปจุดที่เกี่ยวข้องกัน)
> **ห้ามเปลี่ยนเลขข้อ** ของ feature, ปัญหา, phase และคำถาม เพราะแผน backend อ้างอิงเลขเหล่านี้ ข้อใหม่ให้ต่อท้าย

## เป้าหมาย

ระบบมี client 2 ฝั่ง:

1. **Shop:** ฝั่งลูกค้าใช้งาน
2. **Admin:** CMS และจัดการ order ที่เข้ามา

## สิ่งที่ตกลงแล้ว

- แยกเป็น 2 app ที่ build และ deploy แยกกัน แต่อยู่ใน repo เดียว: ปรับ `MyTrophy/` เป็น monorepo ด้วย npm workspaces
- Backend อยู่ใน NestJS monorepo เดิม (`MyTrophyService/`) ไม่แยก repo
- Admin เปิดบน internet และต้อง login
- ตอนนี้มี admin คนเดียวคือเจ้าของ ในอนาคตอาจเพิ่ม admin คนอื่น โดย admin คนแรกเป็นคนเพิ่มสิทธิ์ให้
- เรื่องสิทธิ์ (permission) ของ admin จะคุยกันอีกที
- พัฒนาคนเดียว ณ ตอนนี้
- ฐานข้อมูลใช้ PostgreSQL บน Neon และเก็บไฟล์บน Cloudflare R2 (ตกลงใน scaling-plan 4.1)
- Hosting: frontend ขึ้น Vercel (shop และ admin เป็น 2 project) ส่วน backend ขึ้น VM ด้วย Docker Compose และมี VM staging แยก
- วิธีชำระเงิน: PromptPay QR และบัตรเครดิต (ยังไม่ได้เลือก gateway)
- Generation เปลี่ยนเป็นงานในคิว ไม่ปฏิเสธงานเพราะโหลดเยอะ ให้รอในคิว (scaling-plan 4.4, 4.21)
- ล้างไฟล์ทุกวัน: ลบไฟล์ที่เก่ากว่า 15 วัน แต่ model ล่าสุดของแต่ละ project ยังอยู่ (scaling-plan 4.1, 4.8)

### Auth

- Login ผ่าน Google หรือ Facebook
- เอา email เป็นหลัก
- ชื่อเอามาแค่ prefill ในระบบ ผู้ใช้เปลี่ยนได้ภายหลัง
- ผู้ใช้ตั้งรหัสผ่านได้ เพื่อเข้าระบบโดยไม่ต้องผ่าน Google/Facebook
- แสดงสถานะว่าผูกกับ Google / Facebook ไว้หรือไม่
- การเรียก backend ต้องมี JWT

### Feature ที่ต้องมีฝั่ง admin

1. จัดการ landmark models (ย้ายหน้า `/landmark-models` ปัจจุบันมา), filaments, wordings
2. Global banner สำหรับแสดงโปรโมชั่น
3. Global banner สำหรับประกาศด่วน แสดงแซงหน้าทุก banner
4. รองรับการสั่ง order และชำระเงินผ่านระบบ ทั้งแบบโหลดไฟล์ออกไป และแบบให้พิมพ์สามมิติให้
5. เมนูจัดการ package และราคา, promo code ส่วนลด, point
6. จัดการ user ทั้ง admin และ client
7. Workshop gen 3D (คล้ายระบบปัจจุบัน) และเพิ่ม order เองได้
8. คิว order เรียงแบบ FIFO แสดงเป็นตาราง ลัดคิวได้ มีสถานะ order เพื่อ mark ว่าทำไปหรือยัง

## โครงสร้างที่เสนอ (รอยืนยัน)

### Frontend

```
MyTrophy/
  apps/
    shop/     ← ฝั่งลูกค้า (ย้ายโค้ดปัจจุบันมา)
    admin/    ← CMS, จัดการ order, workshop
  packages/
    shared/   ← types, apiClient, wording, editor + 3D preview, printColors, frameShape
```

- Editor และ 3D preview อยู่ใน `packages/shared` เพื่อให้ workshop ของ admin ใช้ตัวเดียวกับฝั่งลูกค้า
- การลัดคิวใช้ปุ่ม (ขึ้นบนสุด / ขึ้น / ลง) ไม่ใช้ lib drag-and-drop

### Backend

Service ที่มีอยู่: `api-gateway`, `project-service`, `terrain-service`, `model-service`

| Service | งาน |
|---|---|
| `user-service` (ใหม่) | user, auth, การผูก Google/Facebook, admin |
| `order-service` (ใหม่) | package, ราคา, promo code, point, order, payment, print queue |
| `project-service` (เดิม) | เพิ่ม banner (ดูแล wordings อยู่แล้ว) |
| `api-gateway` (เดิม) | เพิ่ม `/api/admin/*` ที่เช็ค admin role ใน JWT (scaling-plan 4.7) ใช้ gateway ตัวเดียว เพราะ admin เปิดบน internet อยู่แล้ว |
| `generation-worker` (ใหม่ จาก scaling-plan 4.4) | รับงาน generate จากคิว (BullMQ + Redis) รันพร้อมกัน 4 งาน |

## ปัญหาในระบบปัจจุบันที่ต้องตัดสินใจก่อน

1. **ฐานข้อมูลเป็น JSON file:** ไม่มี transaction ถ้ามีการเขียนพร้อมกัน ข้อมูลอาจหายหรือเสีย และกันไม่ให้ webhook เดียวกันถูกประมวลผลซ้ำได้ยาก ไม่เหมาะกับ order, payment, point แนะนำย้ายไป PostgreSQL ก่อนเริ่มทำ order
   - **ตัดสินแล้ว:** ย้ายไป PostgreSQL บน Neon ก่อนทำ order (scaling-plan 4.6 และขั้นที่ 6 ของ 4.19)
2. **ไฟล์ model ใครก็โหลดได้:** `GET /api/models/:id/files/:fileName` (`MyTrophyService/apps/api-gateway/src/models/models.controller.ts`) ส่ง 3MF, ZIP และ STL ทุก part โดยไม่เช็คสิทธิ์ อีกทั้ง preview โหลด STL ทุก part เข้า browser ซึ่งเป็นไฟล์ที่ print ได้จริง ถ้าขายไฟล์ ลูกค้าดึงไฟล์จาก devtools ได้โดยไม่ต้องจ่าย
   - **แผน backend:** ลิงก์ download เป็น signed URL ของ R2 ที่ให้เฉพาะเจ้าของ และไฟล์ที่ขายจะให้หลังจ่ายเงินแล้วเท่านั้น (scaling-plan 4.5) ส่วนไฟล์รั่วผ่าน preview ยังรอคำถามข้อ 13
3. **ใครก็กด generate ได้:** แต่ละครั้งใช้ Overpass และ CPU นานถึงประมาณ 60 วินาที พอเปิดบน internet ใครก็ยิงได้
   - **แผน backend:** generate ผ่านคิว BullMQ รันพร้อมกัน 4 งาน งานของ user ที่รออยู่แล้วจะลด priority ของงานถัดไปของ user คนนั้น และ Traefik จำกัด rate ต่อ IP (scaling-plan 4.4, 4.7) ยังรอคำถามข้อ 8
4. **Project ไม่มีเจ้าของ:** ต้องเพิ่ม `ownerId` และตัดสินใจว่าจะทำอะไรกับ project เดิม
   - **แผน backend:** project มีเจ้าของ กติกาการล้างไฟล์เหมือนเดิม และ import จาก `db/*.json` ครั้งเดียว (scaling-plan 4.6, 4.18) ยังรอคำถามข้อ 9 ว่าใครเป็นเจ้าของ project เดิม

## ลำดับ phase (ร่าง รอยืนยัน)

| # | Phase | ขอบเขต |
|---|---|---|
| 1 | Monorepo | ปรับ `MyTrophy/` เป็น `apps/shop`, `apps/admin`, `packages/shared` โดยที่ระบบทำงานเหมือนเดิมทุกอย่าง |
| 2 | PostgreSQL | ย้ายจาก JSON file (ถ้าอนุมัติ) |
| 3 | Auth | Login ผ่าน Google/Facebook, ตั้งรหัสผ่าน, JWT, ผูก project กับเจ้าของ, หน้า login ฝั่ง shop |
| 4 | Admin app | Login, สร้าง admin คนแรก, จัดการ user ทั้ง admin และ client |
| 5 | CMS | ย้ายหน้า landmark models มา, filaments, wordings, banner โปรโมชั่น + banner ประกาศด่วน |
| 6 | Package และราคา | Package, ราคา, promo code |
| 7 | Order | Order + payment + ตารางคิว FIFO (ลัดคิวได้) + สถานะ order |
| 8 | Point | ระบบ point |
| 9 | Workshop | Workshop ของ admin + admin เพิ่ม order เอง |

ลำดับที่รวมกับงาน backend ก่อน go-live อยู่ใน scaling-plan 4.19 (เสนอ รอยืนยัน):
- Phase 1 ทำคู่กับงาน infra ของ backend ได้
- Phase 2 คือขั้นที่ 6 ของ backend
- Phase 3 ทำก่อนระบบคิว เพื่อให้งาน generate ผูกกับ user
- Phase 4–7 ทำก่อน go-live
- Phase 8–9 ทำหลัง go-live

## งาน FE เพิ่มจากแผน backend

งานฝั่ง frontend ที่เกิดจาก scaling-plan section 4 นอกเหนือจาก phase 1–9

1. **Generation แบบคิว** (scaling-plan 4.4, 4.12, 4.15)
   - `POST /api/projects/:id/models` ตอบ `202` พร้อมสถานะ `queued` ไม่รอ model เสร็จ
   - poll `GET /api/projects/:id/models/progress` จนได้ `done` หรือ `failed` แล้ว reload รายการ model
   - สถานะของงาน: `queued` (พร้อมลำดับในคิว), `running` (checklist เหมือนวันนี้), `waitingForService` (พร้อมชื่อ source ที่ล่ม), `done` (พร้อม model id), `failed` (พร้อม error code เดิม)
   - checklist เพิ่มสถานะ "รอคิว"
   - `waitingForService` แสดงว่ารอ source ไหน และ model จะทำต่อเองเมื่อ source กลับมา ผู้ใช้ออกจากหน้าได้
   - งานที่ fail แสดง error และปุ่ม "Try again" ซึ่งส่ง `POST` เดิม
   - ต้องมี wording keys ใหม่
   - ทำพร้อมขั้นที่ 9 ของ scaling-plan 4.19 (หลัง phase 3)
2. **Model หมดอายุ** (scaling-plan 4.8)
   - model ที่ไฟล์ถูกลบมีสถานะ `expired` UI บอกว่าไฟล์หมดอายุ และเสนอให้ generate ใหม่
   - download model ที่หมดอายุได้ `410` code `MODEL_EXPIRED` ต้องเพิ่มใน `errorWording.ts`
3. **Banner สถานะ outside service** (scaling-plan 4.15, 4.18)
   - อ่าน `GET /api/status` ทุก 60 วินาที ถ้ามี source ล่ม banner บอกว่าอะไรใช้ไม่ได้ และงาน generate กำลังรอ
   - ลำดับ banner ที่แผน backend เสนอ: ประกาศด่วน → banner สถานะ outside service → banner โปรโมชั่น
4. **Download และไฟล์ preview** (scaling-plan 4.5, คำถามข้อ 15)
   - API ตอบ JSON `{ url, expiresAt }` ไม่ใช่ `302` โดย URL เป็น signed URL ของ R2 ที่หมดอายุใน 5 นาที
   - `GET /api/models/:id/files/:fileName` ได้ URL ของไฟล์เดียว ส่วน `GET /api/models/:id/files` ได้ URL ของทุกไฟล์ที่ผู้เรียกมีสิทธิ์ preview จึงเรียก API ครั้งเดียว
   - Download: เปิด URL (`location` หรือ `<a href>` ชั่วคราว) ชื่อไฟล์คงเดิม (`mytrophy-<id8>.3mf` ฯลฯ) เพราะ signed URL ตั้ง `Content-Disposition` ไว้
   - Preview: `fetch()` STL จาก R2 ตรงๆ URL หมดอายุใน 5 นาที ถ้าโหลดใหม่หลังจากนั้นต้องขอ URL ใหม่จาก API
5. **Login cookie** (scaling-plan 4.9): ทดสอบ login บน staging subdomain เท่านั้น เพราะ preview ของ PR บน `*.vercel.app` เก็บ login cookie ไม่ได้ (ดูคำถามข้อ 7)
6. **Login ล่ม** (scaling-plan 4.15): ถ้า Google หรือ Facebook ล่ม แสดง notice คนที่ตั้งรหัสผ่านไว้ยัง login ด้วยรหัสผ่านได้
7. **Payment** (scaling-plan 4.15, 4.18)
   - ข้อมูลบัตรไม่ผ่านหน้าเว็บและ server ของเรา แผน backend แนะนำ hosted page ของ gateway (redirect ไม่ต้องใส่ script ของ gateway) ดูคำถามข้อ 16
   - order เป็น paid จาก webhook ของ gateway เท่านั้น ไม่ใช่จากหน้า return ของ browser กลับจาก hosted page แล้ว หน้า order แสดง "รอชำระเงิน" จนกว่า webhook จะ mark ว่า paid
   - PromptPay QR มาจาก gateway แสดงในหน้าของเรา หรือในหน้า hosted page ขึ้นกับ gateway
   - order ที่ไม่จ่ายจะหมดอายุพร้อม QR code และคืน promo code กับ point
   - ถ้า gateway ล่ม หน้า checkout แสดง notice และปิดไว้ order เดิมกับการ download ยังใช้ได้
8. **Admin: งาน generate ที่ fail** (scaling-plan 4.12): เก็บไว้ 7 วัน admin สั่ง retry ได้ด้วย `POST /api/admin/jobs/:id/retry` ต้องมีหน้าจอใน admin (Bull Board เป็นทางเลือกและต้องขออนุมัติ package)
9. **Print queue** (scaling-plan 4.17, 4.18)
   - print queue เป็นตารางใน order-service ไม่ใช่ BullMQ ใช้คำว่า "generation queue" กับ "print queue" แยกกันเสมอ
   - order เก็บประวัติสถานะ (สถานะ, เวลา, ใครตั้ง: admin, ระบบ หรือ gateway) และเก็บว่าใครสร้าง order (ลูกค้าหรือ admin) ตารางของ admin จึงแสดงได้
10. **PDPA** (scaling-plan 4.8, 4.18): ต้องมี privacy policy, consent และการลบ account ตอนลบ account ระบบลบ project, GPX และ model ทันที ส่วน order เก็บไว้แต่ลบข้อมูลส่วนตัว รอ scaling-plan 4.22 ข้อ 8
11. **Filaments ใน CMS** (scaling-plan 4.6): เมื่อ admin แก้ filament ได้ (phase 5) seed ต้องเลิกแทนที่ข้อมูลเดิม เป็นงาน backend แต่ต้องทำพร้อม phase 5
12. **Cloudflare Web Analytics** (scaling-plan 4.17): เป็น script tag ฝั่ง FE ต้องขออนุมัติ

## Package ที่ต้องขออนุมัติ

| Package | ใช้ทำอะไร |
|---|---|
| `@nestjs/jwt` | สร้างและตรวจ JWT |
| ORM | แนะนำ `prisma` (มี migration และสร้าง type ให้ เหมาะกับการทำคนเดียว) ทางอื่นคือ `typeorm` + `@nestjs/typeorm` หรือ `pg` แล้วเขียน SQL เอง ต้องเลือกตัวเดียวกันทั้ง backend (scaling-plan 4.6) |

ส่วนที่ไม่ต้องลง package เพิ่ม:

- OAuth ของ Google/Facebook: ใช้ `fetch` ไม่ต้องใช้ passport
- Hash รหัสผ่าน: ใช้ `crypto.scrypt` ที่มีใน Node
- Payment gateway: เรียก REST API ด้วย `fetch`
- การลัดคิว: ใช้ปุ่ม ไม่ต้องใช้ lib drag-and-drop

ฝั่ง FE ไม่ต้องลง npm package เพิ่ม แต่มี script tag ที่ต้องขออนุมัติ (scaling-plan 4.20):

- Cloudflare Web Analytics
- script ของ payment gateway ถ้าคำถามข้อ 16 เลือก card form แบบฝังในหน้า (แผน backend แนะนำ hosted page ซึ่งไม่ต้องใช้ script)

## คำถามที่ต้องตอบก่อนวางแผนละเอียด

### Auth

1. สมัครใหม่ต้องผ่าน Google/Facebook ก่อนเสมอ แล้วค่อยตั้งรหัสผ่านใช่ไหม? หรือสมัครด้วย email + password ตรงๆ ได้ด้วย? (ทางหลังต้องยืนยัน email จึงต้องมีระบบส่ง email)
   - **ยังเปิด.** ถ้าต้องส่ง email ต้องเลือก email service และให้ผ่าน outside service guard (scaling-plan 4.13, 4.14)
2. ถ้า Google กับ Facebook ใช้ email เดียวกัน ให้รวมเป็น account เดียวอัตโนมัติไหม?
3. Facebook บาง account ไม่มี email (สมัครด้วยเบอร์โทร) จะปฏิเสธ หรือให้กรอก email เอง?
4. ลืมรหัสผ่าน: reset ผ่าน email (ต้องมีระบบส่ง email) หรือให้ login ผ่าน Google/Facebook แล้วตั้งรหัสใหม่?
   - **ยังเปิด.** เรื่อง email service เหมือนข้อ 1
5. Admin login วิธีเดียวกับ client ใช่ไหม? และ account เดียวเป็นได้ทั้ง admin และ client ไหม?
   - **ตอบบางส่วน.** แผน backend ให้ user-service เก็บ user ทุกคน และ `/api/admin/*` เช็ค admin role ใน JWT (scaling-plan 4.6, 4.7) คือใช้ระบบ login เดียวกันแล้วแยกด้วย role ยังเปิด: account เดียวเป็นทั้ง admin และ client ได้ไหม
6. Admin คนแรก: กำหนด email ไว้ใน `.env` แล้ว account ที่ login ด้วย email นั้นได้สิทธิ์ admin (แบบนี้แนะนำ) โอเคไหม?
7. Token: access token อายุสั้น + refresh token เก็บใน httpOnly cookie (แบบนี้แนะนำ) โอเคไหม?
   - **หมายเหตุจาก backend:** browser บล็อกหรือจำกัด cookie ข้ามเว็บ ถ้าใช้ cookie ต้องให้ shop, admin และ api อยู่ใต้โดเมนเดียวกัน เช่น `shop.<domain>`, `admin.<domain>`, `api.<domain>` และ preview ของแต่ละ PR บน `*.vercel.app` จะ login ไม่ได้ (scaling-plan 4.9)

### Project

8. ลูกค้าที่ยังไม่ login ใช้ editor, generate, preview ได้ไหม? หรือต้อง login ก่อน upload GPX?
   - **ยังเปิด.** แผน backend: ถ้าไม่ login จำกัดได้แค่ rate limit ต่อ IP ถ้า login คิวจัด priority ตาม user ได้ (scaling-plan 4.4)
9. Project เดิมใน `db/projects.json`: ย้ายให้เป็นของ admin คนแรก หรือทิ้งไป?
   - **ตอบบางส่วน.** แผน backend import จาก `db/*.json` ครั้งเดียว (scaling-plan 4.6) ยังเปิด: ให้ใครเป็นเจ้าของ project เดิม

### Order / payment

10. Payment gateway ใช้เจ้าไหน: Omise (Opn), 2C2P, Stripe, GB Prime Pay หรือ PromptPay QR + แนบสลิปให้ admin ตรวจเอง? มีบัญชีร้านค้ากับเจ้าไหนอยู่แล้วหรือยัง?
    - **ตอบบางส่วน (2026-11-28):** วิธีจ่ายหลักคือ PromptPay QR และบัตรเครดิต gateway จึงต้องรับได้ทั้งสองแบบ แบบแนบสลิปอย่างเดียวรับบัตรไม่ได้ ยังไม่ได้เลือกเจ้า และยังไม่ได้คิดเรื่องช่องทางขาย
    - การรับเงินฝั่ง backend อยู่ใน scaling-plan 4.18 (webhook, กันประมวลผลซ้ำ, เทียบยอดรายวัน)
11. Order แบบ "พิมพ์ให้": ต้องมีที่อยู่จัดส่ง, ค่าส่ง, เลข tracking ไหม?
    - **ยังเปิด.** แผน backend เตรียม field ค่าส่งของ order พิมพ์ไว้รอคำตอบนี้ (scaling-plan 4.17)
12. Order แบบ "โหลดไฟล์": จ่ายแล้วโหลดได้ทันที หรือต้องเข้าคิวให้ admin ทำด้วย?
    - **รอยืนยัน.** แผน backend ให้ print queue มีเฉพาะ order พิมพ์ที่จ่ายแล้ว และ link download ใช้ได้หลังจ่ายเงิน (scaling-plan 4.18, 4.19) แปลว่า order โหลดไฟล์ไม่เข้าคิว โหลดได้ทันทีหลังจ่าย
13. เรื่องไฟล์รั่วผ่าน preview (ปัญหาข้อ 2): ยอมรับความเสี่ยง หรือให้ preview ใช้ mesh ที่ละเอียดน้อยลงซึ่งเอาไป print ไม่ได้?
    - **ยังเปิด.** แผน backend รอคำตอบนี้ (scaling-plan 4.5)

### DB

14. ย้ายไป PostgreSQL ก่อนทำ order ไหม? ใช้ ORM ตัวไหน?
    - **ตอบแล้ว (2026-11-28):** ย้ายไป PostgreSQL บน Neon ก่อนทำ order ส่วน ORM ยังไม่ได้เลือก

### คำถามใหม่จากการอ่านแผน backend (ต้องตกลงกับ backend)

15. Download ผ่าน `302`: access token ส่งใน header `Authorization` แต่ link `<a href>` ธรรมดาใส่ header ไม่ได้ จะให้ gateway ตอบ JSON `{ url }` แทน `302` แล้ว FE เปิด URL เอง หรือให้ endpoint download เช็คสิทธิ์ผ่าน cookie? และ preview ที่โหลด STL ด้วย `fetch` จาก R2 ต้องตั้ง CORS ของ bucket ให้ origin ของ shop และ admin
    - **ตอบแล้ว (backend, 2026-11-28):** API ตอบ JSON `{ url, expiresAt }` แทน `302` และใช้ auth ทางเดียวคือ header `Authorization` cookie มีแค่ refresh token ที่ใช้ได้เฉพาะ route refresh ไม่มี cookie auth ตอน download bucket ตั้ง CORS ให้ `GET` และ `HEAD` จาก origin ของ shop และ admin ทุก environment เจ้าของและ admin ได้ทุกไฟล์ ไฟล์ที่ขายให้หลังจ่ายเงินแล้ว ไฟล์ preview ตามคำถามข้อ 13 (scaling-plan 4.5) งาน FE อยู่ใน "งาน FE เพิ่มจากแผน backend" ข้อ 4
16. บัตรเครดิต: ใช้ hosted page ของ gateway (redirect ไปหน้าของ gateway ไม่ต้องใส่ script ในหน้าเรา) หรือ card form ฝังในหน้าเรา (ต้องใส่ script ของ gateway ซึ่งต้องขออนุมัติ)?
    - **รอยืนยัน.** แผน backend แนะนำ hosted page: ข้อมูลบัตรไม่ผ่านหน้าเว็บและ server ของเรา ขอบเขต PCI DSS เล็กที่สุด ใช้ได้กับทุก gateway และไม่มี script ที่ต้องขออนุมัติ ส่วน card form แบบฝังต้องใช้ script ของ gateway และงาน PCI เพิ่ม ให้ยืนยันพร้อมคำถามข้อ 10 (scaling-plan 4.18)

## คำถามที่เปิดอยู่ในแผน backend และกระทบ FE (scaling-plan 4.22)

- ข้อ 1: ชื่อ domain ของ shop, admin และ API (login cookie รอข้อนี้)
- ข้อ 3: รอ source ที่ล่มนานสุดเท่าไร (เสนอ 60 นาที) กระทบข้อความ `waitingForService`
- ข้อ 6: ขอบเขต go-live
- ข้อ 7: fairness และ priority ของ generation queue
- ข้อ 8: PDPA (privacy policy, consent, การลบ account)

## คำถามที่จะถามตอนเริ่มแต่ละ phase

- รายละเอียดของ banner โปรโมชั่นและ banner ประกาศด่วน
- กติกาของ promo code
- กติกาของ point
- ความหมายของ "package"
- รายการสถานะ order
- รายละเอียดการที่ admin เพิ่ม order เอง
