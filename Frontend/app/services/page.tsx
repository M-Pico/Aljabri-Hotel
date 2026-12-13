"use client";

import Link from "next/link";
import { useLanguage } from "../components/LanguageProvider";
import { ProcessingTimeBadge, usePublicHotelInfo } from "../components/hotel-info";
import type { MessageKey } from "../i18n";
import type { ProcessingKind } from "./guest-api";

const services: { number: string; title: MessageKey; description: MessageKey; image: string; href: string; eta?: ProcessingKind; review?: true }[] = [
    {
        number: "01",
        title: "service.rooms",
        description: "services.roomsDesc",
        image: "ser2.png",
        href: "/services/rooms",
        eta: "rooms",
    },
    {
        number: "02",
        title: "service.laundry",
        description: "services.laundryDesc",
        image: "ser1.png",
        href: "/services/laundry",
        eta: "laundry",
    },
    {
        number: "03",
        title: "service.cafe",
        description: "services.cafeDesc",
        image: "ser3.png",
        href: "/services/cafe",
        eta: "cafe",
    },
    {
        number: "04",
        title: "service.wifi",
        description: "services.wifiDesc",
        image: "ser4.png",
        href: "/services/wifi",
    },
    {
        number: "05",
        title: "service.review",
        description: "services.reviewDesc",
        image: "ser5.png",
        // رابط التقييم الفعلي من HOTEL_REVIEW_URL؛ إن لم يُضبط تُفتح صفحة الإقامة التي تعرض قسم التقييم.
        href: "/services/wifi",
        review: true,
    },
    {
        number: "06",
        title: "service.reception",
        description: "services.receptionDesc",
        image: "ser6.png",
        href: "/contact",
    },
];

export default function ServicesPage() {
    const { t } = useLanguage();
    const hotel = usePublicHotelInfo();
    const reviewUrl = hotel.info?.review_url ?? null;
    return (
        <main className="min-h-screen bg-[#F7F4ED] px-5 py-16 md:px-10 md:py-20">
            <div className="mx-auto max-w-7xl">

                {/* عنوان الصفحة */}
                <div className="mb-16 text-center md:mb-20">
                    <div className="mx-auto mb-5 flex items-center justify-center gap-3">
                        <span className="h-px w-12 bg-[#A8B9A5]" />
                        <span className="text-xs font-medium tracking-[3px] text-[#A8B9A5]">
                            {t("services.eyebrow")}
                        </span>
                        <span className="h-px w-12 bg-[#A8B9A5]" />
                    </div>

                    <h1 className="mb-5 text-4xl font-bold tracking-wide text-[#234C45] md:text-5xl">
                        {t("nav.services")}
                    </h1>

                    <p className="mx-auto max-w-2xl text-sm leading-8 text-[#77766F] md:text-base">
                        {t("services.intro")}
                    </p>
                </div>

                {/* بطاقات الخدمات */}
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-9">
                    {services.map((service) => (
                        <article
                            key={service.number}
                            className="group overflow-hidden border border-[#E8DED0] bg-white transition-all duration-500 hover:-translate-y-1 hover:shadow-xl"
                        >
                            {/* صورة الخدمة */}
                            <div className="relative h-64 overflow-hidden md:h-72">
                                <div
                                    className="h-full w-full bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                                    style={{ backgroundImage: `url("${service.image}")` }}
                                    role="img"
                                    aria-label={t(service.title)}
                                />
                                <div className="absolute inset-0 bg-black/5 transition-colors duration-500 group-hover:bg-black/15" />
                                <span className="absolute bottom-5 end-5 text-sm font-medium tracking-widest text-white">
                                    {service.number} / 06
                                </span>
                            </div>

                            {/* تفاصيل الخدمة */}
                            <div className="p-6 md:p-7">
                                <h2 className="mb-3 text-xl font-bold text-[#234C45]">
                                    {t(service.title)}
                                </h2>

                                <p className="min-h-16 text-sm leading-8 text-[#77766F]">
                                    {t(service.description)}
                                </p>

                                {service.eta && <ProcessingTimeBadge kind={service.eta} className="mt-4" />}

                                {/* زر اكتشاف الخدمة */}
                                <div className="mt-6 border-t border-[#E8DED0] pt-5">
                                    <Link
                                        href={service.review && reviewUrl ? reviewUrl : service.href}
                                        {...(service.review && reviewUrl ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                                        className="flex items-center justify-between text-sm font-semibold text-[#234C45] transition-colors duration-300 hover:text-[#A8B9A5]"
                                    >
                                        <span>{t("common.exploreService")}</span>
                                        <span className="directional-arrow flex h-9 w-9 items-center justify-center rounded-full border border-[#A8B9A5] text-lg transition-all duration-300 group-hover:bg-[#234C45] group-hover:text-white group-hover:border-[#234C45]">
                                            ←
                                        </span>
                                    </Link>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>

                {/* قسم التواصل */}
                <section className="mt-20 rounded-[60px] bg-[#234C45] px-6 py-14 text-center md:py-16">
                    <p className="mb-3 text-xs tracking-[4px] text-[#A8B9A5]">
                        WE ARE HERE FOR YOU
                    </p>
                    <h2 className="mb-4 text-2xl font-bold text-white md:text-3xl">
                        {t("services.closingTitle")}
                    </h2>
                    <p className="mx-auto mb-8 max-w-xl text-sm leading-8 text-[#E8DED0]">
                        {t("services.closingText")}
                    </p>
                    <Link
                        href="/contact"
                        className="inline-flex items-center gap-5 border border-[#A8B9A5] px-8 py-3 text-sm font-semibold text-white transition-all duration-300 hover:bg-white hover:text-[#234C45]"
                    >
                        {t("nav.contact")}
                        <span className="directional-arrow">←</span>
                    </Link>
                </section>

            </div>
        </main>
    );
}
