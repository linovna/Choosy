# ADR-014: Free names, and a code for each profile

2026-12-17 · Accepted.

**Problem.** A name was unique and made the address of the profile. Among friends, people want to be called Marie, not Marie_92, and the first Marie had
taken it. Changing name also broke the links to one's profile.

**Decision.** Several people may have the same name, of 20 characters at most, short enough to fit wherever it is written. What is unique is
the email address, which signs in and that nobody else sees, and a code of eight characters drawn by lot, which nobody has to choose or remember. The
address of a profile has both, `/u/marie-7k2pr4xt`, and only the code counts: the name is there to be read, and may change.

**Price.** Two people with the same name are told apart by their picture and by what their profile shows, and anyone can take the name of another.
The links to profiles sent before no longer work.

**Rejected.** A unique handle beside the name, as on Instagram: one more thing to choose at sign-up, and the same race for the good ones. The number
of the account in the address: counting up would go through everyone, including the private profiles, which are found by their exact name only.
