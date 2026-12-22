import type { EditionChoice } from './library';
export function editionUsageLabel(edition:EditionChoice){const books=edition.allowed_elsewhere??[];if(!books.length)return null;return `Allowed for ${books.slice(0,3).map(w=>w.title).join(', ')}${books.length>3?` +${books.length-3} more`:''}`;}
export function orderReviewEditions(editions:EditionChoice[],shortlistKeys:string[]=[]){return [...editions].sort((a,b)=>
 Number(!!b.allowed_elsewhere?.length)-Number(!!a.allowed_elsewhere?.length)||Number(b.preferred)-Number(a.preferred)||Number(b.allowed)-Number(a.allowed)||Number(shortlistKeys.includes(b.version_key))-Number(shortlistKeys.includes(a.version_key))||a.languageFamilyName.localeCompare(b.languageFamilyName)||a.versionTitle.localeCompare(b.versionTitle));}
