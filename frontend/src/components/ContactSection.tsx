import React, { useState } from 'react';
import { Check, Mail, Clock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const ContactSection: React.FC = () => {
  const [org, setOrg] = useState('');
  const [contact, setContact] = useState('');
  const [scale, setScale] = useState('50 – 200 人');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <section id="contact" className="border-t border-purple-200/10 pt-28 pb-16 sm:pt-36">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Calm Executive Contact Info */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.22em] text-amber-300/85 uppercase">
              Contact Us
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              联系我们
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-purple-100/75">
              如需大型活动压测评估、深度视觉白标定制或公关会务渠道合作，欢迎提交您的活动需求，顾问团队将为您提供一对一支持。
            </p>

            <div className="mt-8 space-y-4 text-xs text-purple-100/80">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-200/15 bg-white/[0.04] text-amber-300">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-medium text-white">响应时效</div>
                  <div className="mt-0.5 text-purple-200/65">工作日 30 分钟内响应，活动季 7×16 小时在线</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-200/15 bg-white/[0.04] text-amber-300">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-medium text-white">会前彩排支持</div>
                  <div className="mt-0.5 text-purple-200/65">大场活动提供免费全流程模拟彩排与大屏分辨率联调</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-200/15 bg-white/[0.04] text-amber-300">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-medium text-white">商务与渠道对接</div>
                  <div className="mt-0.5 font-mono text-purple-200/65">business@sparklive.cn</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Inline Clean Consultation Form */}
          <div className="glass-panel rounded-3xl p-6 sm:p-8 lg:col-span-7">
            {!submitted ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubmitted(true);
                }}
                className="space-y-4"
              >
                <div className="text-base font-semibold text-white">预约演示与方案咨询</div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-purple-200/75">组织或企业名称</label>
                    <input
                      type="text"
                      required
                      value={org}
                      onChange={(e) => setOrg(e.target.value)}
                      placeholder="单位、团队名称或个人称呼"
                      className="mt-1.5 w-full rounded-xl border border-purple-200/20 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300/60"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-purple-200/75">联系方式（手机 / 微信）</label>
                    <input
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="请输入手机号或微信号"
                      className="mt-1.5 w-full rounded-xl border border-purple-200/20 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300/60"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-purple-200/75">预计活动规模</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {['50 人以内', '50 – 200 人', '200 – 500 人', '500 人以上'].map((opt) => (
                      <button
                        type="button"
                        key={opt}
                        onClick={() => setScale(opt)}
                        className={`cursor-pointer rounded-xl border py-2 text-xs transition ${
                          scale === opt
                            ? 'border-amber-300/60 bg-orange-400/20 font-medium text-white'
                            : 'border-purple-200/14 bg-white/[0.03] text-purple-200/70 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-purple-200/75">活动档期与需求说明（选填）</label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="可简述活动时间、屏幕规格或定制诉求..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-purple-200/20 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300/60"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 py-3 text-sm font-semibold text-[#1B1028] shadow-lg shadow-orange-500/20 transition hover:brightness-105"
                >
                  提交预约信息
                </button>
              </form>
            ) : (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange-400/20 text-amber-200">
                  <Check className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-white">已收到您的咨询</h3>
                <p className="mt-2 text-xs text-purple-100/75">
                  我们将尽快通过 {contact} 联系您，并为 {org}（{scale}）安排演示与方案沟通。
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    setNote('');
                  }}
                  className="mt-6 cursor-pointer rounded-full border border-purple-200/25 px-6 py-2 text-xs font-medium text-purple-100 hover:bg-white/[0.08]"
                >
                  提交新咨询
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Minimal Footer Line */}
        <div className="mt-24 flex flex-col items-center justify-between gap-3 border-t border-purple-200/10 pt-8 text-xs text-purple-200/55 sm:flex-row">
          <BrandLogo size="sm" showText />
          <div>© {new Date().getFullYear()} 星燃现场 · 全场景互动平台</div>
        </div>
      </div>
    </section>
  );
};
