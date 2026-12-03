## Overview
A short presentation, given with slides, on a project to predict the drift of an uncrewed surface vehicle (USV), a drone boat used for ocean monitoring. The motivation was to cut the roughly $300,000 a year spent on round-the-clock watchkeeping. The team did not reach its initial goal, but the LSTM and transformer models beat the baseline: median error fell from about 300 metres to about 220 metres for an hour of drift, with models that train in a few minutes.

## Most important takeaways
- **The result:** both neural models improved clearly on the baseline. Median error went from about 300 m to about 220 m; 90th-percentile error went from 570 m to 433 m (LSTM) and 387 m (transformer). The transformer was the better of the two at the high end.
- **The surprise:** linear regression was expected to do much better than the baseline and did not. It was about the same, sometimes better and sometimes worse.
- **The honest conclusion:** the initial goal was not reached, but the team ended up with a good lightweight prediction model and learned a lot about machine learning.
- **Why it matters:** drift prediction is the first piece of a larger system that would notify a pilot only when intervention is needed, in place of 24/7 watchkeeping.

## Key points
**The vehicle and the problem**
- A USV is a drone boat for ocean monitoring that can operate anywhere in the world and is piloted from a phone or laptop.
- The one shown works as a weather station about 20 miles offshore near San Francisco. Its job is to stay within 10 nautical miles of a retired weather buoy and report wind and wave conditions to local mariners.
- It is autonomous in a sense, but pilots still send navigation commands and avoid collisions with other boats.
- The USV costs around $400,000, so the company keeps watchkeepers on it 24/7, at about $300,000 a year in labour.

**The approach**
- The full goal, a notification system that reduces or replaces 24/7 watchkeeping, was too ambitious, so the team took one piece: train a model to predict drift from months of wind and GPS data.
- Related work: one study used a physics-based model with weather forecasts to predict how long a ship without engine power has before it drifts ashore; another used neural networks to keep adjusting the coefficients so the model improves over time.
- How this project differs: those studies rely on physics, while this model learns from the data. The physics model was computationally heavy; this one is lightweight and simple. The other studies generalise to anywhere in the ocean; this one is trained for one location.
- The question: can a bare-bones model perform as well as a complex physics model?

**Results**
- Baseline (persistence): assume the next hour of drift equals the last hour. It lands within about 300 m of the actual position after one hour.
- For scale, the USV drifts about 900 m an hour on average and 2,300 m at most, so 300 m is "okay, not great".
- Linear regression: about the same as the baseline.
- LSTM and transformer: both improved significantly and took only a few minutes to train. Median error about 220 m. 90th-percentile error down from 570 m to 433 m (LSTM) and 387 m (transformer).

## Transcription slips corrected
- "USB" and "Uncured Surface Vehicle": USV, uncrewed surface vehicle.
- "padded from your phone": piloted from your phone.
- "Auras": ours (it is not a model name).
- "the 9 and 10 error": the 90th-percentile error.
