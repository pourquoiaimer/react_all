#!/bin/bash

# Fetch latest LOL schedule before building
python3 scripts/fetch-lol-schedule.py

# Build the project
npm run build

# Deploy to GitHub Pages
npm run deploy
