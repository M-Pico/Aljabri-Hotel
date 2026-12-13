
"use client";
import { useState, type FormEvent } from "react";
import { useLanguage } from "../components/LanguageProvider";
import { markGuestRoomInvalid, useGuestRoom } from "../components/guest-room";
import { HotelPhoneList, usePublicHotelInfo } from "../components/hotel-info";
import type { MessageKey } from "../i18n";

// قيمة الموضوع تُحفظ بالعربية في لوحة الإدارة، والتسمية تُعرض بلغة النزيل.
const subjects: { value: string; label: MessageKey }[] = [
  { value: "استفسار عام", label: "contact.subjectGeneral" },
  { value: "طلب خدمة", label: "contact.subjectService" },
  { value: "مشكلة أثناء الإقامة", label: "contact.subjectIssue" },
  { value: "ملاحظات واقتراحات", label: "contact.subjectFeedback" },
  { value: "أخرى", label: "contact.subjectOther" },
];

export default function ContactPage() {
  const { t } = useLanguage();
  // الغرفة تُربط من رمز QR الموثّق (token) فيتحقق منه الخادم ويحفظ room_id؛ لا يُكتب رقمها يدويًا في حقل الهاتف.
  const room = useGuestRoom();
  const roomToken = room.status === "valid" ? room.token : null;
  // أرقام الأقسام والبريد من backend/.env عبر GET /api/hotel-info (لا أرقام ثابتة في الكود).
  const hotel = usePublicHotelInfo();
  const [sending,setSending]=useState(false); const [notice,setNotice]=useState("");
  async function send(event:FormEvent<HTMLFormElement>){event.preventDefault();setSending(true);setNotice("");const formElement=event.currentTarget;const form=new FormData(formElement);const payload={name:String(form.get("name")||""),phone:String(form.get("phone")||""),email:String(form.get("email")||"")||null,subject:String(form.get("subject")||""),message:String(form.get("message")||""),...(roomToken?{token:roomToken}:{})};try{const api=(process.env.NEXT_PUBLIC_API_URL||"http://127.0.0.1:8000/api").replace(/\/$/,"");const response=await fetch(`${api}/contact`,{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json().catch(()=>null);if(response.status===403&&roomToken){markGuestRoomInvalid();throw Error(t("common.invalidRoomToken"))}if(!response.ok)throw Error(data?.message||t("contact.sendFailed"));setNotice(t("contact.sent"));formElement.reset()}catch(e){setNotice(e instanceof Error?e.message:t("common.connectionFailed"))}finally{setSending(false)}}
  return (
    <main className="min-h-screen bg-[#F7F4ED] px-5 py-16 md:px-10 md:py-20">
      <div className="mx-auto max-w-6xl">

        {/* عنوان الصفحة */}
        <div className="mb-16 text-center">
          <div className="mb-5 flex items-center justify-center gap-3">
            <span className="h-px w-12 bg-[#A8B9A5]" />
            <span className="text-xs tracking-[3px] text-[#A8B9A5]">
              {t("contact.eyebrow")}
            </span>
            <span className="h-px w-12 bg-[#A8B9A5]" />
          </div>

          <h1 className="mb-5 text-3xl font-bold text-[#234C45] md:text-5xl">
            {t("nav.contact")}
          </h1>

          <p className="mx-auto max-w-2xl text-sm leading-8 text-[#77766F] md:text-base">
            {t("contact.intro")}
          </p>
        </div>

        {/* محتوى الصفحة */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-5">

          {/* معلومات التواصل */}
          <div className="rounded-[35px] bg-[#234C45] p-8 text-white lg:col-span-2 md:p-10">
            <h2 className="mb-4 text-2xl font-bold">
              {t("contact.infoTitle")}
            </h2>

            <p className="mb-10 text-sm leading-8 text-[#E8DED0]">
              {t("contact.infoText")}
            </p>

            <div className="space-y-8">

              <div className="border-b border-white/15 pb-6">
                <p className="mb-2 text-xs text-[#A8B9A5]">
                  {t("contact.hotel")}
                </p>
                <p className="text-lg font-semibold">
                  {t("common.hotelName")}
                </p>
              </div>

              <div className="border-b border-white/15 pb-6">
                <p className="mb-2 text-xs text-[#A8B9A5]">
                  {t("contact.phonesTitle")}
                </p>
                <HotelPhoneList phones={hotel.info?.phones} loading={hotel.loading} tone="dark" />
              </div>

              <div className="border-b border-white/15 pb-6">
                <p className="mb-2 text-xs text-[#A8B9A5]">
                  {t("contact.email")}
                </p>
                <p className="text-sm text-[#E8DED0]">
                  {hotel.info?.email
                    ? <a dir="ltr" href={`mailto:${hotel.info.email}`} className="underline-offset-4 hover:underline">{hotel.info.email}</a>
                    : hotel.loading ? "…" : t("contact.emailPending")}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-[#A8B9A5]">
                  {t("contact.location")}
                </p>
                <p className="text-sm leading-7 text-[#E8DED0]">
                  {t("contact.locationPending")}
                </p>
              </div>

            </div>
          </div>

          {/* نموذج التواصل */}
          <div className="rounded-[35px] border border-[#E8DED0] bg-white p-8 md:p-10 lg:col-span-3">
            <h2 className="mb-3 text-2xl font-bold text-[#234C45]">
              {t("contact.formTitle")}
            </h2>

            <p className="mb-9 text-sm leading-7 text-[#77766F]">
              {t("contact.formText")}
            </p>

            <form className="space-y-6" onSubmit={send}>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="mb-3 block text-sm font-semibold text-[#234C45]">
                    {t("contact.fullName")}
                  </label>
                  <input
                    name="name"
                    type="text"
                    placeholder={t("contact.namePlaceholder")}
                    required
                    className="w-full rounded-xl border border-[#E8DED0] bg-[#F7F4ED] px-4 py-4 text-sm text-[#234C45] outline-none transition focus:border-[#A8B9A5] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-3 block text-sm font-semibold text-[#234C45]">
                    {t("contact.yourPhone")}
                  </label>
                  <input
                    name="phone"
                    type="tel"
                    dir="ltr"
                    required
                    maxLength={30}
                    autoComplete="tel"
                    placeholder={t("contact.phonePlaceholder")}
                    className="w-full rounded-xl border border-[#E8DED0] bg-[#F7F4ED] px-4 py-4 text-sm text-[#234C45] outline-none transition focus:border-[#A8B9A5] focus:bg-white"
                  />
                </div>
              </div>

              <div className={`rounded-xl px-4 py-3 text-sm ${roomToken ? "border border-[#A8B9A5] bg-[#F0F3ED] text-[#234C45]" : "border border-dashed border-[#E8DED0] text-[#77766F]"}`} role="note">
                <span className="me-2 font-semibold">{t("contact.roomNumber")}:</span>
                {roomToken ? t("contact.roomLinked", { room: room.roomNumber }) : t("contact.roomNotLinked")}
              </div>

              <div>
                <label className="mb-3 block text-sm font-semibold text-[#234C45]">
                  {t("contact.email")}
                </label>
                  <input
                    name="email"
                  type="email"
                  placeholder="example@email.com"
                  required
                  className="w-full rounded-xl border border-[#E8DED0] bg-[#F7F4ED] px-4 py-4 text-sm text-[#234C45] outline-none transition focus:border-[#A8B9A5] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-3 block text-sm font-semibold text-[#234C45]">
                  {t("contact.subject")}
                </label>
                <select
                  name="subject"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-[#E8DED0] bg-[#F7F4ED] px-4 py-4 text-sm text-[#234C45] outline-none transition focus:border-[#A8B9A5] focus:bg-white"
                >
                  <option value="" disabled>{t("contact.subjectPlaceholder")}</option>
                  {subjects.map((subject) => <option key={subject.value} value={subject.value}>{t(subject.label)}</option>)}
                </select>
              </div>

              <div>
                <label className="mb-3 block text-sm font-semibold text-[#234C45]">
                  {t("contact.message")}
                </label>
                <textarea
                  name="message"
                  rows={5}
                  required
                  placeholder={t("contact.messagePlaceholder")}
                  className="w-full resize-none rounded-xl border border-[#E8DED0] bg-[#F7F4ED] px-4 py-4 text-sm text-[#234C45] outline-none transition focus:border-[#A8B9A5] focus:bg-white"
                />
              </div>

              {notice&&<p role="status" className="text-sm text-[#234C45]">{notice}</p>}
              <button
                type="submit"
                disabled={sending}
                className="group flex w-full items-center justify-center gap-4 rounded-xl bg-[#234C45] px-6 py-4 text-sm font-semibold text-white transition-all duration-300 hover:bg-[#193A34]"
              >
                {sending?t("common.sending"):t("contact.send")}
                <span className="directional-arrow text-lg">
                  ←
                </span>
              </button>

            </form>
          </div>
        </div>

        {/* ختام الصفحة */}
        <div className="mt-16 rounded-[45px] bg-white px-6 py-10 text-center md:py-12">
          <h2 className="mb-3 text-xl font-bold text-[#234C45] md:text-2xl">
            {t("contact.closingTitle")}
          </h2>
          <p className="text-sm leading-8 text-[#77766F]">
            {t("contact.closingText")}
          </p>
        </div>

      </div>
    </main>
  );
}
