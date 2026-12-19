pub struct Field {
    pub start: usize,
    pub end: usize,
    pub last: bool,
}

pub struct Reader<'a> {
    data: &'a [u8],
    pos: usize,
    delimiter: u8,
}

impl<'a> Reader<'a> {
    pub fn new(data: &'a [u8], pos: usize, delimiter: u8) -> Self {
        Reader { data, pos, delimiter }
    }

    pub fn position(&self) -> usize {
        self.pos
    }

    pub fn done(&self) -> bool {
        self.pos >= self.data.len()
    }

    fn at_boundary(&self, i: usize) -> bool {
        let b = self.data[i];
        b == self.delimiter || b == b'\n' || b == b'\r'
    }

    pub fn next_field(&mut self) -> Field {
        let len = self.data.len();
        let mut i = self.pos;
        let start;
        let end;

        if i < len && self.data[i] == b'"' {
            i += 1;
            start = i;
            loop {
                if i >= len {
                    end = len;
                    break;
                }
                if self.data[i] == b'"' {
                    if i + 1 < len && self.data[i + 1] == b'"' {
                        i += 2;
                        continue;
                    }
                    end = i;
                    i += 1;
                    break;
                }
                i += 1;
            }
            while i < len && !self.at_boundary(i) {
                i += 1;
            }
        } else {
            start = i;
            while i < len && !self.at_boundary(i) {
                i += 1;
            }
            end = i;
        }

        let last = if i >= len {
            true
        } else if self.data[i] == self.delimiter {
            i += 1;
            false
        } else {
            if self.data[i] == b'\r' {
                i += 1;
            }
            if i < len && self.data[i] == b'\n' {
                i += 1;
            }
            true
        };

        self.pos = i;
        Field { start, end, last }
    }
}

pub fn skip_bom(data: &[u8]) -> usize {
    if data.len() >= 3 && data[0] == 0xEF && data[1] == 0xBB && data[2] == 0xBF {
        3
    } else {
        0
    }
}

pub fn detect_delimiter(data: &[u8], start: usize) -> u8 {
    let mut commas = 0u32;
    let mut semicolons = 0u32;
    let mut tabs = 0u32;
    let mut quoted = false;
    for &b in &data[start..] {
        match b {
            b'"' => quoted = !quoted,
            b'\n' if !quoted => break,
            b',' if !quoted => commas += 1,
            b';' if !quoted => semicolons += 1,
            b'\t' if !quoted => tabs += 1,
            _ => {}
        }
    }
    if semicolons > commas && semicolons >= tabs {
        b';'
    } else if tabs > commas && tabs > semicolons {
        b'\t'
    } else {
        b','
    }
}

const POW10: [f64; 23] = [
    1e0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15, 1e16,
    1e17, 1e18, 1e19, 1e20, 1e21, 1e22,
];

fn scale(mantissa: f64, exponent: i32) -> f64 {
    let mut value = mantissa;
    let mut remaining = exponent.clamp(-340, 320);
    while remaining > 22 {
        value *= 1e22;
        remaining -= 22;
    }
    while remaining < -22 {
        value /= 1e22;
        remaining += 22;
    }
    if remaining >= 0 {
        value * POW10[remaining as usize]
    } else {
        value / POW10[(-remaining) as usize]
    }
}

fn is_space(b: u8) -> bool {
    b == b' ' || b == b'\t'
}

pub fn parse_number(bytes: &[u8], decimal_comma: bool) -> Option<f64> {
    let mut s = 0;
    let mut e = bytes.len();
    while s < e && is_space(bytes[s]) {
        s += 1;
    }
    while e > s && is_space(bytes[e - 1]) {
        e -= 1;
    }
    if s == e {
        return None;
    }

    let mut i = s;
    let negative = bytes[i] == b'-';
    if bytes[i] == b'-' || bytes[i] == b'+' {
        i += 1;
    }

    let (decimal, group) = if decimal_comma { (b',', b'.') } else { (b'.', b',') };
    let mut mantissa = 0.0f64;
    let mut exponent = 0i32;
    let mut digits = 0u32;
    let mut seen_decimal = false;

    while i < e {
        let b = bytes[i];
        if b.is_ascii_digit() {
            if digits < 18 {
                mantissa = mantissa * 10.0 + (b - b'0') as f64;
                if seen_decimal {
                    exponent -= 1;
                }
            } else if !seen_decimal {
                exponent += 1;
            }
            digits += 1;
        } else if b == decimal && !seen_decimal {
            seen_decimal = true;
        } else if b != group || seen_decimal {
            break;
        }
        i += 1;
    }
    if digits == 0 {
        return None;
    }

    if i < e && (bytes[i] == b'e' || bytes[i] == b'E') {
        i += 1;
        let exp_negative = i < e && bytes[i] == b'-';
        if i < e && (bytes[i] == b'-' || bytes[i] == b'+') {
            i += 1;
        }
        let mut value = 0i32;
        let mut exp_digits = 0u32;
        while i < e && bytes[i].is_ascii_digit() {
            if value < 1000 {
                value = value * 10 + (bytes[i] - b'0') as i32;
            }
            exp_digits += 1;
            i += 1;
        }
        if exp_digits == 0 {
            return None;
        }
        exponent += if exp_negative { -value } else { value };
    }

    if i != e {
        return None;
    }

    let magnitude = scale(mantissa, exponent);
    Some(if negative { -magnitude } else { magnitude })
}
