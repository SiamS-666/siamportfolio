// Correct the original campaign copy including previously saved CMS fields.
// Keep existing case-study URLs and unrelated financial content intact.
const revisions = [
 ['A look at what remained after costs and how the campaign’s return on investment was calculated.', 'How a Meta Ads campaign generated $4.20 in revenue for every $1 spent on ads.'],
 ['What remained after costs?', 'How much revenue did each ad dollar generate?'],
 ['I divide net profit by total investment. A 4.2× return means $4.20 of net profit for each $1 invested. Revenue divided by advertising spend answers a different question.', 'Return on ad spend (ROAS) compares attributed revenue with ad spend. This campaign generated $4.20 in revenue per $1 spent on ads.'],
 ['How much net profit remained for each dollar invested?', 'How much revenue did each dollar of ad spend generate?'],
 ['A sales total can look impressive while leaving a business with very little profit. The useful question for this campaign was how much the business kept for each dollar it invested.', 'Total sales alone couldn’t tell us how efficiently the ads generated revenue. We needed to compare sales attributed to Meta Ads with the cost of those ads.'],
 ['I evaluated the campaign using net profit divided by total investment. That puts the profit left after costs in the numerator and the full campaign investment in the denominator.', 'I calculated return on ad spend (ROAS) by dividing revenue attributed to the campaign by the amount spent on Meta Ads.'],
 ['The reported return was 4.2×, or 420%. Expressed per dollar, $1 of total investment corresponds to $4.20 in net profit.', 'The campaign achieved 4.2× ROAS. Every $1 spent on ads generated $4.20 in attributed revenue.'],
 ['Return on ad spend uses revenue divided by ad spend. That is a different calculation.', 'ROAS measures revenue, not profit. Product costs, fulfilment and other expenses affect how much the business keeps.'],
 ['For every $1 invested in this campaign, the reported net profit was $4.20.', 'Each $1 of Meta Ads spend generated $4.20 in revenue.'],
 ['ROI is calculated by dividing net profit by the total investment.', 'ROAS is attributed revenue divided by ad spend.'],
 ['ROI is net profit divided by total investment.', 'ROAS is revenue attributed to ads divided by ad spend.'],
 ['Net profit · $4.20 per $1','Revenue · $4.20 per $1 spent'],
 ['$4.20 net profit per $1 invested','$4.20 revenue per $1 spent on ads'],
 ['Net profit per $1 invested','Revenue per $1 spent on ads'],
 ['Return on investment','Return on ad spend'],
 ['return on investment','return on ad spend'],
 ['campaign ROI','campaign ROAS'],
 ['Meta Ads ROI','Meta Ads ROAS'],
 ['4.2× ROI','4.2× ROAS'],
]
export function campaignCopy(html:string){
 for(const [old,value] of revisions)html=html.replaceAll(old,value)
 return html
}
