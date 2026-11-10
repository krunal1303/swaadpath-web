import type { ChatMessage, Locale } from '@/types/domain'
import type { AssistantApi } from '../api/contracts'
import { delay } from './delay'

interface CannedAnswer {
  match: RegExp
  reply: Record<Locale, string>
  recipes?: string[]
}

/**
 * Rule-based stand-in for the AI assistant. The real implementation will live on the backend;
 * the UI only depends on `AssistantApi.sendMessage`.
 */
const answers: CannedAnswer[] = [
  {
    match: /substitut|replace|instead|बदले|जगह/i,
    reply: {
      en: 'Good substitutes keep the same role in the dish:\n\n• **Cream** → blend 10 soaked cashews with ¼ cup milk.\n• **Paneer** → firm tofu, pressed for 15 minutes.\n• **Kasuri methi** → a pinch of dried oregano, though the flavour is milder.\n• **Curd** → thick coconut yoghurt for a dairy-free version.\n\nTell me the recipe and the missing ingredient and I can be more specific.',
      hi: 'अच्छे विकल्प वही काम करते हैं जो असली सामग्री करती है:\n\n• **क्रीम** → 10 भीगे काजू को ¼ कप दूध के साथ पीस लें।\n• **पनीर** → टोफू, 15 मिनट दबाकर।\n• **कसूरी मेथी** → चुटकी भर सूखा ओरेगैनो, स्वाद थोड़ा हल्का रहेगा।\n• **दही** → डेयरी-फ्री के लिए नारियल का दही।\n\nरेसिपी और कमी वाली सामग्री बताएं, मैं और सटीक सुझाव दूँगा।',
    },
  },
  {
    match: /salt|salty|नमक/i,
    reply: {
      en: 'Too salty? Don\'t worry — try one of these:\n\n• Add a boiled, peeled **potato** to the gravy for 10 minutes, then remove it.\n• Stir in a little **curd or cream** to mellow it.\n• Increase the volume with more **tomato purée or water** and simmer.\n\nNext time, add salt in two stages and taste before the final addition.',
      hi: 'नमक ज़्यादा हो गया? चिंता न करें — इनमें से कुछ आज़माएं:\n\n• ग्रेवी में एक उबला **आलू** 10 मिनट के लिए डालें, फिर निकाल दें।\n• थोड़ा **दही या क्रीम** मिलाएं।\n• **टमाटर प्यूरी या पानी** डालकर मात्रा बढ़ाएं और पकाएं।\n\nअगली बार नमक दो बार में डालें और आख़िर में चखें।',
    },
  },
  {
    match: /quick|fast|15|20|minutes|जल्दी|झटपट/i,
    reply: {
      en: 'Here are a few dishes you can finish in about 20 minutes. Masala chai and upma are the most forgiving if you are just starting out.',
      hi: 'ये कुछ व्यंजन लगभग 20 मिनट में बन जाते हैं। शुरुआत कर रहे हैं तो मसाला चाय और उपमा सबसे आसान हैं।',
    },
    recipes: ['masala-chai', 'vegetable-upma', 'paneer-tikka'],
  },
  {
    match: /paneer|पनीर/i,
    reply: {
      en: 'Paneer tip: soak store-bought paneer in hot salted water for 10 minutes before cooking — it becomes soft and absorbs flavour. And add it at the very end; overcooking makes it rubbery.\n\nHere are some paneer recipes to try:',
      hi: 'पनीर टिप: बाज़ार का पनीर पकाने से पहले 10 मिनट गरम नमकीन पानी में भिगोएं — वह मुलायम हो जाता है। और इसे आख़िर में डालें; ज़्यादा पकाने से सख़्त हो जाता है।\n\nये पनीर रेसिपी आज़माएं:',
    },
    recipes: ['paneer-butter-masala', 'palak-paneer', 'paneer-tikka'],
  },
  {
    match: /begin|start|first|easy|शुरु|आसान/i,
    reply: {
      en: 'Great place to start! I recommend this path:\n\n1. **Masala Chai** — learn to control heat and simmer.\n2. **Dal Tadka** — the tadka (tempering) technique is used everywhere.\n3. **Vegetable Pulao** — get confident with rice-to-water ratios.\n\nEach one builds a skill you will use in hundreds of dishes.',
      hi: 'बढ़िया शुरुआत! मेरा सुझाव:\n\n1. **मसाला चाय** — आंच और उबाल को समझें।\n2. **दाल तड़का** — तड़के की तकनीक हर जगह काम आती है।\n3. **वेज पुलाव** — चावल और पानी का अनुपात सीखें।\n\nहर रेसिपी एक ऐसा हुनर सिखाती है जो सैकड़ों व्यंजनों में काम आएगा।',
    },
    recipes: ['masala-chai', 'dal-tadka', 'veg-pulao'],
  },
]

const fallback: Record<Locale, string> = {
  en: 'I can help with substitutions, fixing mistakes, timing, and choosing what to cook. Try asking something like "What can I use instead of cream?" or "Suggest a quick dinner".',
  hi: 'मैं सामग्री के विकल्प, गलतियाँ सुधारने, समय और क्या पकाएं — इन सब में मदद कर सकता हूँ। पूछकर देखें: "क्रीम की जगह क्या डालें?" या "जल्दी बनने वाला डिनर बताओ"।',
}

export const mockAssistantApi: AssistantApi = {
  async sendMessage({ message, locale }) {
    await delay(900 + Math.random() * 600)
    const hit = answers.find((a) => a.match.test(message))
    const reply: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: hit ? hit.reply[locale] : fallback[locale],
      createdAt: new Date().toISOString(),
      suggestedRecipeSlugs: hit?.recipes,
    }
    return reply
  },
}
