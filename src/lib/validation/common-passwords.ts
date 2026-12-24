/** Words that make up the most common passwords, checked with any trailing digits and symbols removed. */
export const COMMON_PASSWORDS = new Set((
  "password passw0rd p@ssword p@ssw0rd passwordpassword password1 qwerty qwertyuiop qwertyuiopasdfghjkl asdfghjkl asdfghjklzxcvbnm zxcvbnm " +
  "1234567890 0123456789 0987654321 9876543210 12345678910 123456789 12345678 1234567 123123123123 1q2w3e4r5t 1q2w3e4r5t6y 1qaz2wsx3edc " +
  "qwerty123456 abcdefghij abcdefghijk abcdefghijkl abc123456 iloveyou iloveyouforever letmein letmeinnow welcome welcomehome welcometo " +
  "administrator admin adminadmin changeme changemenow football basketball baseball superman batman dragon monkey sunshine princess " +
  "trustno1 whatever starwars computer internet michelle jennifer jordan liverpool arsenal chelsea manchester barcelona " +
  "southafrica johannesburg capetown durban pretoria springboks kaizerchiefs orlandopirates bafanabafana mandela " +
  "property vhudzulo property24 secret topsecret default testtest testing test user master login"
).split(" "));
