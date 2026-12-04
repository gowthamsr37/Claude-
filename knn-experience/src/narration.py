"""Narration script, split into short lines so pauses are placed by hand.

The words match the script in the brief. The punctuation only shapes
the delivery (pauses, emphasis); no line is sped up to fit a duration.
"""

VOICE = "af_heart"   # Kokoro's highest-rated English voice
LANG = "en-us"

# id, text, speed, pause after (seconds)
LINES = [
    ("hook",      "What if an AI could make a prediction... without ever training a model?", 1.0, 0.45),
    ("golden",    "This golden point belongs to one of these two groups.",                   1.0, 0.25),
    ("which",     "But how do we know which one?",                                           0.98, 1.05),
    ("knn",       "K-Nearest Neighbors measures distances,",                                 0.98, 0.20),
    ("closest",   "and finds the K closest examples.",                                       0.98, 0.95),
    ("two",       "Two vote cyan.",                                                          0.98, 0.25),
    ("one",       "One votes orange.",                                                       0.98, 0.30),
    ("wins",      "Cyan wins!",                                                              1.0, 1.55),
    ("change",    "But what happens if we change just one number?",                          0.98, 2.05),
    ("four",      "Now four vote orange, and three vote cyan.",                              1.0, 0.30),
    ("same",      "Same data. Different K. Completely different prediction.",                0.96, 1.00),
    ("smaller",   "Smaller K values react strongly to individual points.",                   1.0, 0.30),
    ("larger",    "Larger K values usually create smoother decisions, but may miss important patterns.", 1.0, 0.70),
    ("training",  "No complex training.",                                                    1.0, 0.25),
    ("stored",    "Just stored examples, distances, and votes.",                             1.0, 0.30),
    ("thats",     "That's K-Nearest Neighbors.",                                             1.0, 0.75),
    ("follow",    "Follow Curious Data Scientist, to see algorithms come alive.",             1.0, 0.0),
]

# Narration starts this long after frame 0 (the hook text is already on screen).
LEAD_IN = 0.25
# Silence after the last line, for the closing card and the loop back.
TAIL = 1.6
