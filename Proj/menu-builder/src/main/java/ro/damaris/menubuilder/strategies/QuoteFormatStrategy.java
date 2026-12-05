package ro.damaris.menubuilder.strategies;

public class QuoteFormatStrategy implements FormatStrategy {

    @Override
    public String format(String text) {
        if (text == null) {
            return "« »";
        }
        return "« " + text + " »";
    }
}
