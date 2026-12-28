//! Which names answer what someone types: `app/core/names.py` calls `closenesses`.

use pyo3::prelude::*;

/// How well a name answers, the lowest being the best: the name itself, its start, the start of one of its words, a part
/// of it, its start with one mistake. None is not at all.
fn closeness(typed: &str, letters: &[char], name: &str, typo_from: usize) -> Option<u8> {
    if typed == name {
        return Some(0);
    }
    if name.starts_with(typed) {
        return Some(1);
    }
    let after_a_sign = |at: usize| name[..at].chars().next_back().is_some_and(|before| !before.is_alphanumeric());
    let mut from = 0;
    let mut is_inside = false;
    while let Some(at) = name[from..].find(typed).map(|at| from + at) {
        if after_a_sign(at) {
            return Some(2);
        }
        is_inside = true;
        from = at + name[at..].chars().next().map_or(1, char::len_utf8);
    }
    if letters.len() >= 2 && is_inside {
        return Some(3);
    }
    (letters.len() >= typo_from && starts_with_a_typo(letters, name)).then_some(4)
}

fn starts_with_a_typo(typed: &[char], name: &str) -> bool {
    // Beyond one more letter than what is typed, nothing is looked at.
    let name: Vec<char> = name.chars().take(typed.len() + 1).collect();
    let same = typed.iter().zip(&name).take_while(|(a, b)| a == b).count();
    let (a, b) = (&typed[same..], &name[same..]);
    let (rest_of_a, rest_of_b) = (a.get(1..).unwrap_or_default(), b.get(1..).unwrap_or_default());
    rest_of_b.starts_with(rest_of_a) // a wrong letter
        || b.starts_with(rest_of_a) // one too many
        || rest_of_b.starts_with(a) // one missing
        || (a.len() >= 2 && b.len() >= 2 && a[0] == b[1] && a[1] == b[0] && b[2..].starts_with(&a[2..]))
    // two swapped
}

/// Of each name, both `plain` but for the capitals of our alphabet: lowering them here is most of the gain.
#[pyfunction]
#[pyo3(signature = (typed, names, *, typo_from))]
pub fn closenesses(
    typed: &str,
    names: Vec<Bound<'_, pyo3::types::PyString>>,
    typo_from: usize,
) -> PyResult<Vec<Option<u8>>> {
    let letters: Vec<char> = typed.chars().collect();
    let mut plain = String::new();
    names
        .iter()
        .map(|name| {
            plain.clear();
            plain.push_str(&name.to_cow()?);
            plain.make_ascii_lowercase();
            Ok(closeness(typed, &letters, &plain, typo_from))
        })
        .collect()
}
