import { isEmail } from 'class-validator';

import type {
  WebsiteContactSpec,
} from '../../templates/types/website-spec';

export type ContactLinkType =
  | 'email'
  | 'phone'
  | 'whatsapp';

export interface ContactLink {
  type: ContactLinkType;
  label: string;
  value: string;
  href: string;
}

const internationalPhone = /^\+[1-9]\d{7,14}$/;

export function getContactLinks(
  contact: WebsiteContactSpec,
): ContactLink[] {
  const links: ContactLink[] = [];

  const email = contact.email?.trim();
  const phone = contact.phone?.trim();
  const whatsapp = contact.whatsapp?.trim();

  if (email && isEmail(email)) {
    links.push({
      type: 'email',
      label: 'Email us',
      value: email,
      href: `mailto:${encodeURIComponent(email).replace(/%40/g, '@')}`,
    });
  }

  if (phone && internationalPhone.test(phone)) {
    links.push({
      type: 'phone',
      label: 'Call us',
      value: phone,
      href: `tel:${phone}`,
    });
  }

  if (
    whatsapp &&
    internationalPhone.test(whatsapp)
  ) {
    links.push({
      type: 'whatsapp',
      label: 'Chat on WhatsApp',
      value: whatsapp,
      href: `https://wa.me/${whatsapp.slice(1)}`,
    });
  }

  return links;
}