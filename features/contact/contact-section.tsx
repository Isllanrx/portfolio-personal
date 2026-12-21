'use client'
import type { Dictionary } from '@/i18n/get-dictionary'
import { useState } from 'react'
import { Mail, Send, CheckCircle2 } from 'lucide-react'
import { Github, Linkedin } from '@/shared/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function ContactSection({ dict: t }: { dict: Dictionary }) {
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const subject = formData.get('projectType') as keyof typeof t.contact.form.options | null
    const lines = [
      'Olá, Isllan!',
      '',
      `Meu nome é *${formData.get('name')}*.`,
      `E-mail: ${formData.get('email')}`,
      `Assunto: ${subject ? t.contact.form.options[subject] : '-'}`,
    ]
    const url = `https://wa.me/5527996414848?text=${encodeURIComponent(lines.join('\n'))}`
    window.open(url, '_blank', 'noopener,noreferrer')
    setWhatsappUrl(url)
  }

  return (
    <section id="contact" className="py-16 lg:py-24 px-6 md:px-12 lg:px-24 border-t border-border scroll-mt-20">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 lg:mb-16">
          <h2 className="text-3xl lg:text-5xl font-bold mb-4 tracking-tight">
            {t.contact.title}
          </h2>
          <p className="text-lg lg:text-xl text-muted-foreground max-w-2xl leading-relaxed">
            {t.contact.description}
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_320px] gap-8 lg:gap-10 items-stretch">
          <div className="h-full">
            {whatsappUrl ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 lg:p-12 rounded-3xl bg-secondary/10 border border-border">
                <div className="w-12 h-12 lg:w-16 lg:h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6">
                  <CheckCircle2 className="w-6 h-6 lg:w-8 lg:h-8 text-primary" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t.contact.form.successTitle}</h3>
                <p className="text-muted-foreground">
                  {t.contact.form.successMessage}
                </p>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                >
                  {t.contact.form.reopen}
                </a>
              </div>
            ) : (
              <form onSubmit={handleSubmit} autoComplete="on" className="h-full flex flex-col gap-4 p-6 lg:p-8 rounded-3xl bg-secondary/10 border border-border">
                <div className="mb-1">
                  <h3 className="text-lg lg:text-xl font-bold tracking-tight">
                    {t.contact.form.cardTitle}
                  </h3>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="contact-name" className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground ml-1">
                      {t.contact.form.name}
                    </label>
                    <Input
                      id="contact-name"
                      name="name"
                      autoComplete="name"
                      placeholder={t.contact.form.namePlaceholder}
                      required
                      maxLength={100}
                      minLength={2}
                      className="bg-secondary/20 border-border/50 focus:border-primary/50 transition-colors h-11 w-full"
                    />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="contact-email" className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground ml-1">
                      {t.contact.form.email}
                    </label>
                    <Input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder={t.contact.form.emailPlaceholder}
                      required
                      maxLength={100}
                      className="bg-secondary/20 border-border/50 focus:border-primary/50 transition-colors h-11 w-full text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="contact-project-type" className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground ml-1">
                    {t.contact.form.projectType}
                  </label>
                  <Select name="projectType" required>
                    <SelectTrigger id="contact-project-type" className="w-full bg-secondary/20 border-border/50 focus:border-primary/50 transition-colors data-[size=default]:h-auto min-h-11 py-2.5 whitespace-normal text-left *:data-[slot=select-value]:line-clamp-2">
                      <SelectValue placeholder={t.contact.form.projectPlaceholder} className="min-w-0" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clt">{t.contact.form.options.clt}</SelectItem>
                      <SelectItem value="backend">{t.contact.form.options.backend}</SelectItem>
                      <SelectItem value="automation">{t.contact.form.options.automation}</SelectItem>
                      <SelectItem value="other">{t.contact.form.options.other}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 text-sm font-semibold mt-auto"
                >
                  <span className="flex items-center gap-2">
                    {t.contact.form.submit}
                    <Send className="w-4 h-4" />
                  </span>
                </Button>
              </form>
            )}
          </div>

          <aside className="space-y-4 lg:space-y-6">
            <div className="p-6 rounded-2xl bg-secondary/20 border border-border space-y-6">
              <div className="space-y-4">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
                  {t.contact.directLinks}
                </h3>
                <div className="grid gap-3">
                  {[
                    { icon: Mail, label: 'Email', value: 'isllan.toso79@gmail.com', href: 'mailto:isllan.toso79@gmail.com' },
                    { icon: Linkedin, label: 'LinkedIn', value: '/in/isllantoso', href: 'https://linkedin.com/in/isllantoso' },
                    { icon: Github, label: 'GitHub', value: '@Isllanrx', href: 'https://github.com/Isllanrx' },
                  ].map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-3 p-3 rounded-xl hover:bg-background transition-all border border-transparent hover:border-border"
                    >
                      <div className="w-10 h-10 rounded-lg bg-background flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors border border-border/50">
                        <link.icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold uppercase tracking-tighter text-muted-foreground truncate">
                          {link.label}
                        </div>
                        <div className="text-sm font-medium break-all">
                          {link.value}
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
