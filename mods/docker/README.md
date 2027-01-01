# Docker

A right-side Docker panel for the current machine’s containers and images, with logs, shell, Inspect and batch actions.

![Docker](preview.png)

Runs the Docker CLI through Herdr `exec` on the active machine. It caches rows per machine, refreshes the two lists independently and verifies every force removal before and after the command.

This module is part of the single [Herdr Kit release](../../README.md). The complete integration is in the [Herdr Pulse layout](../../layouts/herdr-pulse).
