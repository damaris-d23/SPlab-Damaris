package ro.damaris.menubuilder.strategies;

public class UppercaseFormatStrategy implements FormatStrategy {

    @Override
    public String format(String text) {
        if (text == null) {
            return "";
        }
        return text.toUpperCase();
    }
}
