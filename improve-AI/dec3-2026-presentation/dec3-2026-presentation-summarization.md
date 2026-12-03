OVERVIEW
The recording discusses a project to develop a system for predicting the drift of a USB (Uncured Surface Vehicle), a drone boat used for ocean monitoring. The goal is to reduce or replace the need for 24/7 watchkeepers, which would save significant labor costs.

KEY POINTS
• A USB is a drone boat used for ocean monitoring, operating as a weather station and reporting wind and wave conditions.
• The current system requires pilots to send navigational commands and avoid collisions, with a cost of $300,000 in labor per year.
• The goal is to develop a system that can predict drift using months of wind and GPS data, reducing the need for watchkeepers.
• Previous studies used physics-based models and neural networks, but were computationally intensive and not specific to the USB's location.
• Auras, the developed model, learns from data and is lightweight and simple.
• The baseline prediction method was persistence, which assumed the last hour of drift would be the same as the next hour.
• Linear regression performed similarly to persistence, while long short-term memory (LSTM) and transformer models improved significantly over the baseline.
• The median error fell to 220 meters with LSTM and 387 meters with transformer models.